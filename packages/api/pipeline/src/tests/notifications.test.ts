import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { pushEndpoint } from "@hackerfeed/api-features/testing";
import {
	notifications,
	pushSubscriptions,
} from "@hackerfeed/entity-state/tables";
import { ORPCError } from "@orpc/client";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "./support/test";

const INDIA_DIGEST = {
	mode: "digest",
	digestTime: "08:00",
	timeZone: "Asia/Kolkata",
} as const;

function notify(
	database: DatabaseContext,
	appUserId: string,
	createdAt: string,
	editionDate = createdAt.slice(0, 10),
) {
	return database.insert(notifications).values({
		appUserId,
		kind: "new_papers",
		dedupeKey: `new_papers:${editionDate}`,
		editionDate,
		paperCount: 3,
		createdAt,
	});
}

async function endpointsOf(database: DatabaseContext, appUserId: string) {
	return (await database.select().from(pushSubscriptions).all())
		.filter((row) => row.appUserId === appUserId)
		.map((row) => row.endpoint)
		.sort();
}

describe("notification access", () => {
	test(
		"needs a signed-in reader for every procedure",
		INTEGRATION,
		async ({ api }) => {
			for (const [path, method] of [
				["list", "GET"],
				["settings", "GET"],
				["markRead", "POST"],
				["updateSettings", "POST"],
				["subscribePush", "POST"],
				["unsubscribePush", "POST"],
			]) {
				const response = await api.request(`/api/rpc/notifications/${path}`, {
					method,
				});
				expect(response.status).toBe(401);
			}
		},
	);
});

describe("notification settings", () => {
	test(
		"are off, at 08:00 in no zone yet, for a reader who never chose",
		INTEGRATION,
		async ({ api }) => {
			expect(await api.as("user_reader").notifications.settings()).toEqual({
				mode: "off",
				digestTime: "08:00",
				timeZone: null,
				nextDigestAt: null,
			});
		},
	);

	test(
		"schedule the next digest in UTC from the reader's local time and zone",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");

			const saved = await reader.notifications.updateSettings(INDIA_DIGEST);

			expect(saved).toMatchObject({ mode: "digest", timeZone: "Asia/Kolkata" });
			const next = new Date(saved.nextDigestAt ?? "");
			expect(next.getTime()).toBeGreaterThan(Date.now());
			expect(next.getTime() - Date.now()).toBeLessThanOrEqual(86_400_000);
			// 08:00 in India is 02:30 UTC.
			expect(next.toISOString().slice(11)).toBe("02:30:00.000Z");
			expect(await reader.notifications.settings()).toEqual(saved);
		},
	);

	test(
		"have no next digest unless digests are on",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");
			await reader.notifications.updateSettings(INDIA_DIGEST);

			expect(
				await reader.notifications.updateSettings({
					...INDIA_DIGEST,
					mode: "instant",
				}),
			).toMatchObject({ mode: "instant", nextDigestAt: null });
		},
	);

	test.for([
		{ ...INDIA_DIGEST, timeZone: "Mars/Olympus_Mons" },
		{ ...INDIA_DIGEST, timeZone: "" },
		{ ...INDIA_DIGEST, digestTime: "24:00" },
		{ ...INDIA_DIGEST, digestTime: "8:00" },
		{ ...INDIA_DIGEST, mode: "hourly" },
	])(
		"refuse $mode at $digestTime in '$timeZone'",
		INTEGRATION,
		async (input, { api }) => {
			await expect(
				api
					.as("user_reader")
					// @ts-expect-error: invalid on purpose
					.notifications.updateSettings(input),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
		},
	);

	test(
		"are each reader's own",
		INTEGRATION,
		async ({ world: { alice, bob } }) => {
			await alice.client.notifications.updateSettings(INDIA_DIGEST);

			expect(await bob.client.notifications.settings()).toMatchObject({
				mode: "off",
				timeZone: null,
			});
		},
	);
});

describe("the inbox", () => {
	test(
		"lists only the reader's own notifications, newest first",
		INTEGRATION,
		async ({ database, world: { alice, bob } }) => {
			await notify(database, alice.appUserId, "2026-06-21T00:05:00.000Z");
			await notify(database, alice.appUserId, "2026-06-22T00:05:00.000Z");
			await notify(database, bob.appUserId, "2026-06-23T00:05:00.000Z");

			const inbox = await alice.client.notifications.list();

			expect(inbox.unreadCount).toBe(2);
			expect(inbox.items.map((item) => item.editionDate)).toEqual([
				"2026-06-22",
				"2026-06-21",
			]);
		},
	);

	test(
		"marks read only the reader's own, up to the newest one they saw",
		INTEGRATION,
		async ({ database, world: { alice, bob } }) => {
			await notify(database, alice.appUserId, "2026-06-21T00:05:00.000Z");
			await notify(database, alice.appUserId, "2026-06-22T00:05:00.000Z");
			await notify(database, bob.appUserId, "2026-06-21T00:05:00.000Z");

			await alice.client.notifications.markRead({
				through: "2026-06-21T00:05:00.000Z",
			});

			expect(
				(await alice.client.notifications.list()).items.map((item) => [
					item.editionDate,
					item.read,
				]),
			).toEqual([
				["2026-06-22", false],
				["2026-06-21", true],
			]);
			expect((await bob.client.notifications.list()).unreadCount).toBe(1);
		},
	);
});

describe("push subscriptions", () => {
	test.for([
		"https://evil.example/push",
		"http://fcm.googleapis.com/fcm/send/abc",
		"https://fcm.googleapis.com.evil.example/fcm/send/abc",
		"https://fcm.googleapis.com:8443/fcm/send/abc",
		"https://user@fcm.googleapis.com/fcm/send/abc",
		"not a url",
	])(
		"refuse %s, which isn't a browser push service",
		INTEGRATION,
		async (endpoint, { api, database }) => {
			await expect(
				api.as("user_reader").notifications.subscribePush({ endpoint }),
			).rejects.toBeInstanceOf(ORPCError);
			expect(await database.select().from(pushSubscriptions)).toEqual([]);
		},
	);

	test.for([
		"https://fcm.googleapis.com/fcm/send/abc",
		"https://updates.push.services.mozilla.com/wpush/v2/abc",
		"https://web.push.apple.com/abc",
		"https://wns2-par02p.notify.windows.com/w/?token=abc",
	])("accept %s", INTEGRATION, async (endpoint, { api, database }) => {
		await api.as("user_reader").notifications.subscribePush({ endpoint });

		expect(await database.select().from(pushSubscriptions)).toMatchObject([
			{ endpoint },
		]);
	});

	test(
		"move a browser to whoever subscribed it last, and unsubscribe only one's own",
		INTEGRATION,
		async ({ database, world: { alice, bob } }) => {
			const shared = { endpoint: pushEndpoint("shared-laptop") };
			await alice.client.notifications.subscribePush(shared);
			await bob.client.notifications.subscribePush(shared);

			expect(await endpointsOf(database, alice.appUserId)).toEqual([]);
			expect(await endpointsOf(database, bob.appUserId)).toEqual([
				shared.endpoint,
			]);

			await alice.client.notifications.unsubscribePush(shared);
			expect(await endpointsOf(database, bob.appUserId)).toEqual([
				shared.endpoint,
			]);
			await bob.client.notifications.unsubscribePush(shared);
			expect(await endpointsOf(database, bob.appUserId)).toEqual([]);
		},
	);

	test(
		"keep at most ten browsers per reader",
		INTEGRATION,
		async ({ api, database }) => {
			const reader = api.as("user_reader");
			for (let index = 0; index < 12; index++)
				await reader.notifications.subscribePush({
					endpoint: pushEndpoint(`browser-${index}`),
				});

			expect(await database.select().from(pushSubscriptions)).toHaveLength(10);
		},
	);
});
