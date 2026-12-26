import {
	notificationSchedules,
	notifications,
	userSettings,
} from "@hackerfeed/entity-state/tables";
import { Effect, Option } from "effect";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { dailyPapersEntry } from "../testing/data";
import { appUserIdOf, ingestEdition } from "../testing/seed";
import { NotificationRepository } from "./repository";
import { reschedule } from "./service";
import {
	deliverAt,
	EDITION,
	INDIA_DIGEST,
	inboxOf,
	NEXT_EDITION,
	runAt,
	scheduleOf,
	settingsAt,
} from "./testing";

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
			const at = "2026-06-21T02:31:00Z";
			const withRepository = <A>(
				use: (
					repository: NotificationRepository["Service"],
				) => Effect.Effect<A, unknown>,
			) =>
				runAt(
					database,
					at,
					NotificationRepository.use(use).pipe(
						Effect.provide(NotificationRepository.layer),
					),
				);
			const stale = Option.getOrThrow(
				await withRepository((repository) => repository.getSchedule(reader)),
			);

			await deliverAt(database, "2026-06-21T02:30:00Z");
			const delivered = await scheduleOf(database, reader);
			const written = await withRepository((repository) =>
				repository.saveSchedule(
					reader,
					reschedule(
						INDIA_DIGEST,
						stale,
						{ ...INDIA_DIGEST, digestTime: "09:00" },
						new Date(at),
					),
					stale,
					at,
				),
			);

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
