import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { NotificationMode } from "@hackerfeed/entity-state/notifications";
import {
	notificationSchedules,
	notifications,
	pushSubscriptions,
	userSettings,
} from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { createSettingsService } from "../settings/service";
import { INTEGRATION, test } from "../test";
import { dailyPapersEntry } from "../testing/data";
import { createVapidKeys, pushEndpoint } from "../testing/external-services";
import { appUserIdOf, ingestEdition } from "../testing/seed";
import { runNotificationDelivery } from "./delivery";
import { createNotificationRepository } from "./repository";
import { createNotificationService, reschedule } from "./service";
import { createWebPushSender } from "./web-push";

const EDITION = "2026-06-20";
const NEXT_EDITION = "2026-06-21";

type NotificationChoice = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string;
};

const INDIA_DIGEST: NotificationChoice = {
	mode: "digest",
	digestTime: "08:00",
	timeZone: "Asia/Kolkata",
};

function settingsAt(database: DatabaseContext, iso: string) {
	const now = () => new Date(iso);
	const settings = createSettingsService(database, { now });
	const notificationService = createNotificationService(database, { now });
	return {
		subscribePush: notificationService.subscribePush,
		async updateSettings(
			appUserId: string,
			{ mode, digestTime, timeZone }: NotificationChoice,
		) {
			const saved = await settings.update(appUserId, [
				{ name: "paperNotifications", value: mode },
				{ name: "digestTime", value: digestTime },
				{ name: "timeZone", value: timeZone },
			]);
			return { ...saved, ...(await notificationService.schedule(appUserId)) };
		},
	};
}

function deliverAt(
	database: DatabaseContext,
	iso: string,
	options: Parameters<typeof runNotificationDelivery>[1] = {},
) {
	return runNotificationDelivery(database, { now: new Date(iso), ...options });
}

async function inboxOf(database: DatabaseContext, appUserId: string) {
	return (await createNotificationService(database).list(appUserId)).items;
}

async function scheduleOf(database: DatabaseContext, appUserId: string) {
	const [row] = await database
		.select()
		.from(notificationSchedules)
		.where(eq(notificationSchedules.appUserId, appUserId));
	return row;
}

describe("instant notifications", () => {
	test(
		"tell a reader once about each ingested edition",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			const result = await deliverAt(database, "2026-06-21T00:05:00Z");

			expect(result.instant).toBe(1);
			expect((await inboxOf(database, reader))[0]?.id).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
			);
			expect(await inboxOf(database, reader)).toMatchObject([
				{
					kind: "new_papers",
					editionDate: EDITION,
					paperCount: 2,
					createdAt: "2026-06-21T00:05:00.000Z",
					read: false,
				},
			]);
		},
	);

	test(
		"are not repeated by a rerun of the job or of the ingestion",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T00:05:00Z");
			await ingestEdition({ database, huggingFace }, EDITION);
			await Promise.all([
				deliverAt(database, "2026-06-21T00:10:00Z"),
				deliverAt(database, "2026-06-21T00:10:00Z"),
			]);

			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"come once per edition, however many papers it has",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			await ingestEdition({ database, huggingFace }, NEXT_EDITION, [
				dailyPapersEntry({ arxivId: "2606.00003" }),
				dailyPapersEntry({ arxivId: "2606.00004" }),
				dailyPapersEntry({ arxivId: "2606.00005" }),
			]);
			await deliverAt(database, "2026-06-22T00:05:00Z");

			expect(
				(await inboxOf(database, reader)).map(({ editionDate, paperCount }) => [
					editionDate,
					paperCount,
				]),
			).toEqual(
				expect.arrayContaining([
					[EDITION, 2],
					[NEXT_EDITION, 3],
				]),
			);
		},
	);

	test(
		"skip editions ingested before the reader turned them on",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await ingestEdition({ database, huggingFace }, EDITION);
			await settingsAt(database, "2026-06-21T00:01:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await deliverAt(database, "2026-06-21T00:05:00Z");

			expect(await inboxOf(database, reader)).toEqual([]);
		},
	);

	test(
		"go only to readers who chose them",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const off = await appUserIdOf(database, "user_off");
			const digest = await appUserIdOf(database, "user_digest");
			const untouched = await appUserIdOf(database, "user_untouched");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(off, { ...INDIA_DIGEST, mode: "off" });
			await settings.updateSettings(digest, INDIA_DIGEST);

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T00:05:00Z");

			for (const reader of [off, digest, untouched]) {
				expect(await inboxOf(database, reader)).toEqual([]);
			}
		},
	);
});

describe("daily digests", () => {
	test(
		"go out at the reader's local time with the papers stored since the last one",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			const saved = await settingsAt(
				database,
				"2026-06-20T12:00:00Z",
			).updateSettings(reader, INDIA_DIGEST);
			expect(saved.nextDigestAt).toBe("2026-06-21T02:30:00.000Z");

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T02:29:00Z");
			expect(await inboxOf(database, reader)).toEqual([]);

			const result = await deliverAt(database, "2026-06-21T02:30:00Z");

			expect(result.digests).toBe(1);
			expect(await inboxOf(database, reader)).toMatchObject([
				{ kind: "daily_digest", editionDate: EDITION, paperCount: 2 },
			]);
			expect(await scheduleOf(database, reader)).toMatchObject({
				nextDigestAt: "2026-06-22T02:30:00.000Z",
				lastDigestDate: "2026-06-21",
			});
		},
	);

	test(
		"are never sent twice, even by runs at the same moment",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);

			await Promise.all([
				deliverAt(database, "2026-06-21T02:30:00Z"),
				deliverAt(database, "2026-06-21T02:30:00Z"),
			]);
			await deliverAt(database, "2026-06-21T02:35:00Z");
			await deliverAt(database, "2026-06-21T23:00:00Z");

			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"cover only papers stored since the previous digest",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T02:30:00Z");

			await ingestEdition({ database, huggingFace }, NEXT_EDITION, [
				dailyPapersEntry({ arxivId: "2606.00003" }),
			]);
			await deliverAt(database, "2026-06-22T02:30:00Z");

			expect(await inboxOf(database, reader)).toMatchObject([
				{ editionDate: NEXT_EDITION, paperCount: 1 },
				{ editionDate: EDITION, paperCount: 2 },
			]);
		},
	);

	test(
		"catch up in one digest after the job missed days",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await ingestEdition({ database, huggingFace }, NEXT_EDITION, [
				dailyPapersEntry({ arxivId: "2606.00003" }),
			]);

			await deliverAt(database, "2026-06-23T12:00:00Z");

			expect(await inboxOf(database, reader)).toMatchObject([
				{ kind: "daily_digest", editionDate: NEXT_EDITION, paperCount: 3 },
			]);
			expect((await scheduleOf(database, reader))?.nextDigestAt).toBe(
				"2026-06-24T02:30:00.000Z",
			);
		},
	);

	test(
		"take the place of that day's digest when a catch-up goes out first",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await ingestEdition({ database, huggingFace }, NEXT_EDITION, [
				dailyPapersEntry({ arxivId: "2606.00003" }),
			]);

			await deliverAt(database, "2026-06-22T01:00:00Z");
			await deliverAt(database, "2026-06-22T02:30:00Z");

			expect(await inboxOf(database, reader)).toHaveLength(1);
			expect(await scheduleOf(database, reader)).toMatchObject({
				lastDigestDate: "2026-06-22",
				nextDigestAt: "2026-06-23T02:30:00.000Z",
			});
		},
	);

	test(
		"a few minutes late, past midnight, still count as their own day",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				{ mode: "digest", digestTime: "23:58", timeZone: "UTC" },
			);
			await ingestEdition({ database, huggingFace }, "2026-06-19");

			await deliverAt(database, "2026-06-21T00:02:00Z");

			expect(await inboxOf(database, reader)).toHaveLength(1);
			expect(await scheduleOf(database, reader)).toMatchObject({
				lastDigestDate: "2026-06-20",
				nextDigestAt: "2026-06-21T23:58:00.000Z",
			});
		},
	);

	test(
		"stay due when the reader saves the same settings again",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);

			const resaved = await settingsAt(
				database,
				"2026-06-21T02:31:00Z",
			).updateSettings(reader, INDIA_DIGEST);
			await deliverAt(database, "2026-06-21T02:35:00Z");

			expect(resaved.nextDigestAt).toBe("2026-06-21T02:30:00.000Z");
			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"keep their progress when a settings save read the row before a digest went out",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			const repository = createNotificationRepository(database);
			const stale = await repository.getSchedule(reader);

			await deliverAt(database, "2026-06-21T02:30:00Z");
			const delivered = await scheduleOf(database, reader);
			const at = new Date("2026-06-21T02:31:00Z");
			const written = await repository
				.saveSchedule(
					reader,
					reschedule(
						INDIA_DIGEST,
						stale,
						{ ...INDIA_DIGEST, digestTime: "09:00" },
						at,
					),
					stale,
					at.toISOString(),
				)
				.all();

			expect(written).toEqual([]);
			expect(await scheduleOf(database, reader)).toEqual(delivered);
		},
	);

	test(
		"drain a backlog over successive runs, oldest first",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const readers = await Promise.all(
				["a", "b", "c"].map((name) => appUserIdOf(database, `user_${name}`)),
			);
			for (const reader of readers)
				await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
					reader,
					INDIA_DIGEST,
				);
			await ingestEdition({ database, huggingFace }, EDITION);

			const first = await deliverAt(database, "2026-06-21T02:30:00Z", {
				digestsPerRun: 2,
			});
			const second = await deliverAt(database, "2026-06-21T02:35:00Z", {
				digestsPerRun: 2,
			});

			expect([first.digests, second.digests]).toEqual([2, 1]);
			for (const reader of readers)
				expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"put off a reader whose digest can't be scheduled, so others still go out",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const broken = await appUserIdOf(database, "user_broken");
			const reader = await appUserIdOf(database, "user_reader");
			await database.insert(userSettings).values({
				appUserId: broken,
				paperNotifications: "digest",
				digestTime: "08:00",
				timeZone: "Not/A_Zone",
			});
			await database.insert(notificationSchedules).values({
				appUserId: broken,
				nextDigestAt: "2026-06-21T00:00:00.000Z",
				digestCursor: "2026-06-19T12:00:00.000Z",
				updatedAt: "2026-06-20T12:00:00.000Z",
			});
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);

			await deliverAt(database, "2026-06-21T02:30:00Z", { digestsPerRun: 1 });
			await deliverAt(database, "2026-06-21T02:35:00Z", { digestsPerRun: 1 });

			expect((await scheduleOf(database, broken))?.nextDigestAt).toBe(
				"2026-06-21T03:30:00.000Z",
			);
			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"keep the papers for the next digest when the day's key is already taken",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await database.insert(notifications).values({
				appUserId: reader,
				kind: "daily_digest",
				dedupeKey: "daily_digest:Asia/Kolkata:2026-06-21",
				editionDate: "2026-06-19",
				paperCount: 1,
				createdAt: "2026-06-20T03:00:00.000Z",
			});

			await deliverAt(database, "2026-06-21T02:30:00Z");

			expect(await scheduleOf(database, reader)).toMatchObject({
				nextDigestAt: "2026-06-22T02:30:00.000Z",
				digestCursor: "2026-06-19T12:00:00.000Z",
				lastDigestDate: null,
			});
		},
	);

	test(
		"neither skip nor repeat a day when the reader moves west",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			const tokyo = { ...INDIA_DIGEST, timeZone: "Asia/Tokyo" };
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				tokyo,
			);
			await ingestEdition({ database, huggingFace }, "2026-06-19");
			await deliverAt(database, "2026-06-20T23:00:00Z");

			const moved = await settingsAt(
				database,
				"2026-06-21T00:00:00Z",
			).updateSettings(reader, { ...tokyo, timeZone: "America/Los_Angeles" });
			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T15:00:00Z");

			expect(moved.nextDigestAt).toBe("2026-06-21T15:00:00.000Z");
			expect(await inboxOf(database, reader)).toHaveLength(2);
		},
	);

	test(
		"don't repeat papers instant notifications already announced",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T00:05:00Z");

			await settingsAt(database, "2026-06-21T01:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await deliverAt(database, "2026-06-21T02:30:00Z");

			expect(await inboxOf(database, reader)).toMatchObject([
				{ kind: "new_papers" },
			]);
		},
	);

	test(
		"skip a day with no new papers and still come the next day",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);

			await deliverAt(database, "2026-06-21T02:30:00Z");
			expect(await inboxOf(database, reader)).toEqual([]);
			expect((await scheduleOf(database, reader))?.nextDigestAt).toBe(
				"2026-06-22T02:30:00.000Z",
			);

			await ingestEdition({ database, huggingFace }, NEXT_EDITION);
			await deliverAt(database, "2026-06-22T02:30:00Z");
			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"come once a day when the reader moves the time later the same day",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T12:00:00Z").updateSettings(
				reader,
				INDIA_DIGEST,
			);
			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T02:30:00Z");

			const moved = await settingsAt(
				database,
				"2026-06-21T03:00:00Z",
			).updateSettings(reader, { ...INDIA_DIGEST, digestTime: "20:00" });

			expect(moved.nextDigestAt).toBe("2026-06-22T14:30:00.000Z");
		},
	);

	test("follow a change of time zone", INTEGRATION, async ({ database }) => {
		const reader = await appUserIdOf(database, "user_reader");
		const settings = settingsAt(database, "2026-06-20T12:00:00Z");

		await settings.updateSettings(reader, INDIA_DIGEST);
		const moved = await settings.updateSettings(reader, {
			...INDIA_DIGEST,
			timeZone: "America/New_York",
		});

		expect(moved).toMatchObject({
			timeZone: "America/New_York",
			nextDigestAt: "2026-06-21T12:00:00.000Z",
		});
	});

	test(
		"stop when the reader turns them off",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T12:00:00Z");
			await settings.updateSettings(reader, INDIA_DIGEST);
			await settings.updateSettings(reader, { ...INDIA_DIGEST, mode: "off" });

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T02:30:00Z");

			expect(await inboxOf(database, reader)).toEqual([]);
		},
	);
});

describe("push notifications", () => {
	test(
		"nudge each of the reader's browsers, with no payload",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const other = await appUserIdOf(database, "user_other");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("laptop"));
			await settings.subscribePush(reader, pushEndpoint("phone"));
			await settings.subscribePush(other, pushEndpoint("other"));
			await ingestEdition({ database, huggingFace }, EDITION);

			const result = await deliverAt(database, "2026-06-21T00:05:00Z", {
				push: createWebPushSender({
					...keys,
					subject: "https://hackerfeed.test",
				}),
			});

			expect(result.pushes).toBe(2);
			expect(pushService.requests.map((request) => request.url).sort()).toEqual(
				[pushEndpoint("laptop"), pushEndpoint("phone")],
			);
			const [request] = pushService.requests;
			expect(request?.headers.get("ttl")).toBe("86400");
			expect(await request?.arrayBuffer()).toHaveProperty("byteLength", 0);
		},
	);

	test(
		"carry a VAPID token the push service can verify",
		INTEGRATION,
		async ({ pushService }) => {
			const keys = await createVapidKeys();
			const send = createWebPushSender(
				{ ...keys, subject: "https://hackerfeed.test" },
				{ now: () => new Date("2026-06-21T00:00:00Z") },
			);

			expect(await send(pushEndpoint("laptop"))).toBe("sent");

			const authorization =
				pushService.requests[0]?.headers.get("authorization");
			const [, token, publicKey] =
				authorization?.match(/^vapid t=([^,]+), k=(.+)$/) ?? [];
			expect(publicKey).toBe(keys.publicKey);
			const [header, claims, signature] = (token ?? "").split(".");
			expect(
				await crypto.subtle.verify(
					{ name: "ECDSA", hash: "SHA-256" },
					keys.verifyKey,
					Buffer.from(signature ?? "", "base64url"),
					new TextEncoder().encode(`${header}.${claims}`),
				),
			).toBe(true);
			expect(
				JSON.parse(Buffer.from(claims ?? "", "base64url").toString()),
			).toEqual({
				aud: "https://fcm.googleapis.com",
				exp: Date.parse("2026-06-21T12:00:00Z") / 1000,
				sub: "https://hackerfeed.test",
			});
		},
	);

	test(
		"forget a browser the push service says is gone",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("old"));
			await settings.subscribePush(reader, pushEndpoint("current"));
			pushService.respondTo(pushEndpoint("old"), 410);
			await ingestEdition({ database, huggingFace }, EDITION);

			await deliverAt(database, "2026-06-21T00:05:00Z", {
				push: createWebPushSender({ ...keys, subject: "https://x.test" }),
			});

			expect(
				await database
					.select({ endpoint: pushSubscriptions.endpoint })
					.from(pushSubscriptions),
			).toEqual([{ endpoint: pushEndpoint("current") }]);
		},
	);

	test(
		"keep a browser on a 403, which can be our own key's fault",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("laptop"));
			pushService.respondTo(pushEndpoint("laptop"), 403);
			await ingestEdition({ database, huggingFace }, EDITION);

			const result = await deliverAt(database, "2026-06-21T00:05:00Z", {
				push: createWebPushSender({ ...keys, subject: "https://x.test" }),
			});

			expect(result.pushes).toBe(0);
			expect(
				await database
					.select({ endpoint: pushSubscriptions.endpoint })
					.from(pushSubscriptions),
			).toEqual([{ endpoint: pushEndpoint("laptop") }]);
		},
	);
});

test(
	"notifications older than 90 days are deleted",
	INTEGRATION,
	async ({ database, huggingFace }) => {
		const reader = await appUserIdOf(database, "user_reader");
		await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(reader, {
			...INDIA_DIGEST,
			mode: "instant",
		});
		await ingestEdition({ database, huggingFace }, EDITION);
		await deliverAt(database, "2026-06-21T00:05:00Z");

		await deliverAt(database, "2026-09-19T00:04:00Z");
		expect(await database.select().from(notifications)).toHaveLength(1);
		await deliverAt(database, "2026-09-19T00:06:00Z");
		expect(await database.select().from(notifications)).toEqual([]);
	},
);

test(
	"the database refuses a digest time the clock doesn't have",
	INTEGRATION,
	async ({ database }) => {
		const reader = await appUserIdOf(database, "user_reader");

		await expect(
			database.insert(userSettings).values({
				appUserId: reader,
				paperNotifications: "digest",
				digestTime: "24:30",
				timeZone: "UTC",
			}),
		).rejects.toThrow();
	},
);
