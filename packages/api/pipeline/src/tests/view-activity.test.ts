import {
	openTestDatabase,
	type TestDatabase,
} from "@hackerfeed/api-database/testing";
import {
	appUserIdOf,
	hnStory,
	ingestEdition,
} from "@hackerfeed/api-features/testing";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import {
	activityEvents,
	hfPapers,
	stories,
} from "@hackerfeed/entity-state/tables";
import { eq, sql } from "drizzle-orm";
import { describe, expect } from "vitest";
import { createTestApi } from "./support/api";
import { INTEGRATION, test } from "./support/test";

function events(database: TestDatabase) {
	return database
		.select({
			appUserId: activityEvents.appUserId,
			action: activityEvents.action,
			storyId: activityEvents.storyId,
			paperId: activityEvents.paperId,
			lastUpdatedBy: activityEvents.lastUpdatedBy,
		})
		.from(activityEvents)
		.orderBy(activityEvents.id)
		.all();
}

type Prepared = ReturnType<TestDatabase["$client"]["prepare"]>;

/** The same D1, adding up the rows its statements read. */
function countRowsRead(client: TestDatabase["$client"]) {
	let total = 0;
	const counting = (statement: Prepared): Prepared =>
		new Proxy(statement, {
			get(target, key) {
				if (key === "bind")
					return (...values: unknown[]) => counting(target.bind(...values));
				if (key === "all")
					return async () => {
						const result = await target.all();
						total += result.meta.rows_read;
						return result;
					};
				return Reflect.get(target, key);
			},
		});
	return {
		binding: new Proxy(client, {
			get: (target, key) =>
				key === "prepare"
					? (query: string) => counting(target.prepare(query))
					: Reflect.get(target, key),
		}),
		rowsRead: () => total,
	};
}

describe("recording a story view", () => {
	test(
		"stores the story and logs each click as the signed-in reader",
		INTEGRATION,
		async ({ api, database }) => {
			const alice = api.as("user_alice");

			await alice.views.story({ action: "read", story: hnStory() });
			await alice.views.story({
				action: "discussion_opened",
				story: hnStory({ title: "Edited title", score: 50 }),
			});
			await alice.views.story({
				action: "chat_opened",
				story: hnStory(),
			});

			const storedStories = await database.select().from(stories).all();
			expect(storedStories).toMatchObject([
				{ hnStoryId: 123, title: "Original title", score: 42 },
			]);
			const reader = await appUserIdOf(database, "user_alice");
			const storyId = storedStories[0]?.id;
			expect(await events(database)).toEqual(
				["story.read", "story.discussion_opened", "story.chat_opened"].map(
					(action) => ({
						appUserId: reader,
						action,
						storyId,
						paperId: null,
						lastUpdatedBy: reader,
					}),
				),
			);
		},
	);

	test(
		"rejects unknown actions without logging anything",
		INTEGRATION,
		async ({ api, database }) => {
			await expect(
				api.as("user_alice").views.story({
					action: "favorited",
					story: hnStory(),
				} as unknown as { action: "read"; story: HackerNewsStoryRecord }),
			).rejects.toThrow();
			expect(await events(database)).toEqual([]);
		},
	);
});

describe("when a reader last viewed stories", () => {
	test(
		"is the latest read or discussion open of that reader alone",
		INTEGRATION,
		async ({ api, database }) => {
			const alice = api.as("user_alice");
			await alice.views.story({ action: "read", story: hnStory() });
			await alice.views.story({
				action: "discussion_opened",
				story: hnStory(),
			});
			await alice.views.story({
				action: "chat_opened",
				story: hnStory({ id: 456 }),
			});
			await api
				.as("user_bob")
				.views.story({ action: "read", story: hnStory({ id: 789 }) });
			const [first, second] = await database
				.select({ id: activityEvents.id })
				.from(activityEvents)
				.orderBy(activityEvents.id);
			for (const [event, occurredAt] of [
				[first, "2026-11-20 09:30:00"],
				[second, "2026-11-21 08:00:00"],
			] as const) {
				await database
					.update(activityEvents)
					.set({ occurredAt })
					.where(eq(activityEvents.id, event?.id ?? 0))
					.run();
			}

			await expect(
				alice.views.storiesLastViewed({ hnStoryIds: [123, 456, 789] }),
			).resolves.toEqual([
				{ hnStoryId: 123, lastViewedAt: new Date("2026-11-21T08:00:00Z") },
			]);
		},
	);

	test(
		"doesn't read the rest of the reader's history",
		INTEGRATION,
		async ({ database, workos, api }) => {
			const alice = api.as("user_alice");
			for (const id of [1, 2])
				await alice.views.story({ action: "read", story: hnStory({ id }) });
			const [old] = await database
				.select()
				.from(activityEvents)
				.orderBy(activityEvents.id);
			if (!old) throw new Error("No view was recorded");
			const { id: _, ...event } = old;
			await database.run(
				sql`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 500)
					INSERT INTO activity_events (appUserId, action, lastUpdatedBy, storyId)
					SELECT ${event.appUserId}, ${event.action}, ${event.lastUpdatedBy}, ${event.storyId} FROM n`,
			);

			const { binding, rowsRead } = countRowsRead(database.$client);
			await createTestApi(workos, openTestDatabase(binding))
				.as("user_alice")
				.views.storiesLastViewed({ hnStoryIds: [2] });

			expect(rowsRead()).toBeGreaterThan(0);
			expect(rowsRead()).toBeLessThan(100);
		},
	);

	test(
		"is empty when no stories are asked about",
		INTEGRATION,
		async ({ api }) => {
			await expect(
				api.as("user_alice").views.storiesLastViewed({ hnStoryIds: [] }),
			).resolves.toEqual([]);
		},
	);

	test(
		"asks about at most 50 stories, below D1's bound-parameter limit",
		INTEGRATION,
		async ({ api }) => {
			const hnStoryIds = Array.from({ length: 51 }, (_, index) => index + 1);

			await expect(
				api.as("user_alice").views.storiesLastViewed({ hnStoryIds }),
			).rejects.toThrow();
		},
	);
});

describe("recording a paper view", () => {
	test(
		"logs the click against the stored paper as the signed-in reader",
		INTEGRATION,
		async ({ api, database, huggingFace }) => {
			await ingestEdition({ database, huggingFace }, "2026-06-20");
			const alice = api.as("user_alice");

			await alice.views.paper({ action: "read", arxivId: "2606.00001" });
			await alice.views.paper({
				action: "chat_opened",
				arxivId: "2606.00001",
			});

			const [paper] = await database
				.select({ id: hfPapers.id })
				.from(hfPapers)
				.where(eq(hfPapers.arxivId, "2606.00001"));
			const reader = await appUserIdOf(database, "user_alice");
			expect(await events(database)).toEqual(
				["paper.read", "paper.chat_opened"].map((action) => ({
					appUserId: reader,
					action,
					storyId: null,
					paperId: paper?.id,
					lastUpdatedBy: reader,
				})),
			);
		},
	);

	test(
		"answers NOT_FOUND for a paper that is not stored",
		INTEGRATION,
		async ({ api, database }) => {
			await expect(
				api
					.as("user_alice")
					.views.paper({ action: "read", arxivId: "2607.99999" }),
			).rejects.toMatchObject({
				_tag: "PaperNotFound",
				arxivId: "2607.99999",
			});
			expect(await events(database)).toEqual([]);
		},
	);

	test(
		"rejects a malformed arXiv ID",
		INTEGRATION,
		async ({ api, database }) => {
			await expect(
				api
					.as("user_alice")
					.views.paper({ action: "read", arxivId: "not-an-arxiv-id" }),
			).rejects.toThrow();
			expect(await events(database)).toEqual([]);
		},
	);
});
