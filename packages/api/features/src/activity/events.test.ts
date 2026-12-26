import { layerD1 } from "@hackerfeed/api-database/client";
import type { TestDatabase } from "@hackerfeed/api-database/testing";
import { activityEvents, stories } from "@hackerfeed/entity-state/tables";
import { Effect } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { appUserIdOf } from "../testing/seed";
import { readerActivityEvents, recordActivity } from "./events";

async function seedReaders(database: TestDatabase) {
	const [story] = await database
		.insert(stories)
		.values({ hnStoryId: 123 })
		.returning();
	return {
		alice: await appUserIdOf(database, "user_alice"),
		bob: await appUserIdOf(database, "user_bob"),
		storyId: story?.id ?? "",
	};
}

const run = <A, E>(
	database: TestDatabase,
	use: (sql: SqlClient) => Effect.Effect<A, E>,
) =>
	SqlClient.use(use).pipe(
		Effect.provide(layerD1(database.$client)),
		Effect.runPromise,
	);

const readStory = (database: TestDatabase, appUserId: string) =>
	run(database, (sql) =>
		recordActivity(
			sql,
			appUserId,
			"story.read",
			sql`id FROM stories WHERE hnStoryId = 123`,
		),
	);

describe("a reader's activity events", () => {
	test("show only that reader's events", INTEGRATION, async ({ database }) => {
		const { alice, bob } = await seedReaders(database);
		for (const reader of [alice, bob, alice]) await readStory(database, reader);

		const rows = await run(
			database,
			(sql) => sql`SELECT appUserId FROM ${readerActivityEvents(sql, alice)}`,
		);

		expect(rows).toEqual([{ appUserId: alice }, { appUserId: alice }]);
	});

	test(
		"are recorded as the reader's own",
		INTEGRATION,
		async ({ database }) => {
			const { alice, storyId } = await seedReaders(database);

			await readStory(database, alice);

			expect(await database.select().from(activityEvents)).toEqual([
				expect.objectContaining({
					appUserId: alice,
					lastUpdatedBy: alice,
					action: "story.read",
					storyId,
					paperId: null,
				}),
			]);
		},
	);
});
