import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	interestAlerts,
	interestCandidateStories,
} from "@hackerfeed/entity-state/tables";
import { desc, eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { appUserIdOf } from "../testing";
import { runInterestAlerts } from "./run";
import { createInterestAlertService } from "./service";

const NOW = new Date("2026-12-16T12:00:00Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function posted(
	hnStoryId: number,
	title: string,
	{ points = 200, hoursOld = 2 }: { points?: number; hoursOld?: number } = {},
) {
	return {
		hnStoryId,
		title,
		url: `https://example.com/${hnStoryId}`,
		points,
		commentCount: 12,
		postedAt: new Date(NOW.getTime() - hoursOld * HOUR),
	};
}

async function reader(
	database: DatabaseContext,
	workosUserId: string,
	topics: string[],
	settings: { enabled?: boolean; dailyLimit?: number } = {},
) {
	const appUserId = await appUserIdOf(database, workosUserId);
	const service = createInterestAlertService(database, () => NOW);
	for (const label of topics)
		await service.saveTopic(appUserId, label, "followed");
	await service.updateSettings(appUserId, {
		enabled: true,
		sensitivity: "balanced",
		...settings,
	});
	return appUserId;
}

const run = (database: DatabaseContext, now = NOW) =>
	runInterestAlerts(database, { now: () => now, isEnabled: () => true });

const alertsOf = (database: DatabaseContext, appUserId: string) =>
	database
		.select()
		.from(interestAlerts)
		.where(eq(interestAlerts.appUserId, appUserId))
		.orderBy(desc(interestAlerts.createdAt))
		.all();

describe("the interest alerts job", () => {
	test(
		"alerts each reader about fresh stories on topics they follow",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(
				posted(1, "Rust 2.0 is out", { points: 420 }),
				posted(2, "A Go garbage collector", { points: 180 }),
				posted(3, "Python packaging, again", { points: 900 }),
			);
			const alice = await reader(database, "user_alice", ["Rust"]);
			const bob = await reader(database, "user_bob", ["go"]);
			await reader(database, "user_carol", ["rust"], { enabled: false });

			const result = await run(database);

			expect(result).toMatchObject({
				candidates: 3,
				readers: 2,
				alertsSent: 2,
			});
			expect(await alertsOf(database, alice)).toEqual([
				expect.objectContaining({ hnStoryId: 1, topic: "Rust", points: 420 }),
			]);
			expect(await alertsOf(database, bob)).toEqual([
				expect.objectContaining({ hnStoryId: 2, topic: "go" }),
			]);
		},
	);

	test(
		"skips readers the interestAlerts flag is off for",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(posted(1, "Rust 2.0 is out"));
			const alice = await reader(database, "user_alice", ["rust"]);

			const result = await runInterestAlerts(database, {
				now: () => NOW,
				isEnabled: (workosUserId) => workosUserId !== "user_alice",
			});

			expect(result.readers).toBe(0);
			expect(await alertsOf(database, alice)).toEqual([]);
		},
	);

	test(
		"skips stories on a topic the reader hid, and pauses a topic after two Not for me",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(
				posted(1, "Rust and Google", { points: 500 }),
				posted(2, "Go one", { points: 400, hoursOld: 3 }),
				posted(3, "Go two", { points: 300, hoursOld: 4 }),
				posted(4, "Go three", { points: 200, hoursOld: 5 }),
			);
			const alice = await reader(database, "user_alice", ["rust", "go"], {
				dailyLimit: 10,
			});
			const service = createInterestAlertService(database, () => NOW);
			await service.saveTopic(alice, "google", "muted");

			await run(database);
			let alerts = await alertsOf(database, alice);
			expect(alerts.map((alert) => alert.hnStoryId)).toEqual([2]);

			await service.feedback(alice, alerts[0]?.id ?? "", "not_interested");
			await run(database, new Date(NOW.getTime() + HOUR));
			alerts = await alertsOf(database, alice);
			expect(alerts.map((alert) => alert.hnStoryId).sort()).toEqual([2, 3]);

			const third = alerts.find((alert) => alert.hnStoryId === 3);
			await service.feedback(alice, third?.id ?? "", "not_interested");
			await run(database, new Date(NOW.getTime() + 2 * HOUR));
			expect(await alertsOf(database, alice)).toHaveLength(2);
		},
	);

	test(
		"pauses a topic after two recent Not for me, even on old alerts",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			const later = new Date(NOW.getTime() + 20 * DAY);
			const postedLater = (id: number, title: string, points: number) => ({
				...posted(id, title, { points }),
				postedAt: new Date(later.getTime() - 2 * HOUR),
			});
			hackerNews.post(
				posted(1, "Go one", { points: 400 }),
				posted(2, "Go two", { points: 300, hoursOld: 3 }),
				postedLater(3, "Go three", 500),
			);
			const alice = await reader(database, "user_alice", ["go"], {
				dailyLimit: 10,
			});
			await run(database);
			await run(database, new Date(NOW.getTime() + HOUR));
			const old = await alertsOf(database, alice);
			expect(old).toHaveLength(2);

			const service = createInterestAlertService(database, () => later);
			for (const alert of old)
				await service.feedback(alice, alert.id, "not_interested");
			await run(database, later);

			expect(await alertsOf(database, alice)).toHaveLength(2);
		},
	);

	test(
		"never alerts twice about a story and keeps to the daily limit",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(
				posted(1, "Rust one", { points: 300 }),
				posted(2, "Go one", { points: 290 }),
				posted(3, "Zig one", { points: 280 }),
			);
			const alice = await reader(
				database,
				"user_alice",
				["rust", "go", "zig"],
				{
					dailyLimit: 2,
				},
			);

			await run(database);
			await run(database, new Date(NOW.getTime() + HOUR));

			expect(
				(await alertsOf(database, alice))
					.map((alert) => alert.hnStoryId)
					.sort(),
			).toEqual([1, 2]);
			expect(await database.select().from(interestAlerts).all()).toHaveLength(
				2,
			);
		},
	);

	test(
		"skips stories too quiet for the reader's sensitivity",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(posted(1, "Rust tips", { points: 120 }));
			const alice = await reader(database, "user_alice", ["rust"]);

			await run(database);
			expect(await alertsOf(database, alice)).toEqual([]);

			await createInterestAlertService(database).updateSettings(alice, {
				sensitivity: "broad",
			});
			await run(database);
			expect(await alertsOf(database, alice)).toHaveLength(1);
		},
	);

	test(
		"fills 90 days of candidate stories one past day per run, then prunes older ones",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(
				posted(1, "Today", { hoursOld: 1 }),
				posted(2, "Yesterday", { hoursOld: 30 }),
				posted(3, "Two days ago", { hoursOld: 50 }),
			);

			const first = await run(database);
			const second = await run(database);
			const ids = async () =>
				(
					await database
						.select({ id: interestCandidateStories.hnStoryId })
						.from(interestCandidateStories)
						.all()
				)
					.map(({ id }) => id)
					.sort();

			expect(first.backfilledDay).not.toBeNull();
			expect(second.backfilledDay).not.toEqual(first.backfilledDay);
			expect(await ids()).toEqual([1, 2, 3]);

			await run(database, new Date(NOW.getTime() + 91 * DAY));
			expect(await ids()).not.toContain(1);
		},
	);

	test(
		"still alerts when filling a past day fails",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(posted(1, "Rust 2.0 is out"));
			const alice = await reader(database, "user_alice", ["rust"]);
			const realFetch = (await import("./client")).fetchStoriesPosted;

			const result = await runInterestAlerts(database, {
				now: () => NOW,
				isEnabled: () => true,
				fetchStories: (from, to) =>
					to.getTime() < NOW.getTime()
						? Promise.reject(new Error("Hacker News search failed with 503"))
						: realFetch(from, to),
			});

			expect(result).toMatchObject({ backfilledDay: null, alertsSent: 1 });
			expect(await alertsOf(database, alice)).toHaveLength(1);
		},
	);

	test(
		"sends nothing and keeps earlier alerts when Hacker News is down",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post(posted(1, "Rust one"));
			const alice = await reader(database, "user_alice", ["rust"]);
			await run(database);
			hackerNews.failNext(503);

			await expect(run(database)).rejects.toThrow("503");
			expect(await alertsOf(database, alice)).toHaveLength(1);
		},
	);
});
