import { resolvePrincipal } from "@hackerfeed/api-auth";
import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { activityEvents, stories } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { insertActivityEvent, readerActivityEvents } from "./events";

async function seedReaders(database: DatabaseContext) {
	const alice = await resolvePrincipal(database, "user_alice");
	const bob = await resolvePrincipal(database, "user_bob");
	const [story] = await database
		.insert(stories)
		.values({ hnStoryId: 123 })
		.returning()
		.all();
	return {
		alice: alice.appUserId,
		bob: bob.appUserId,
		storyId: story?.id ?? "",
	};
}

describe("a reader's activity events", () => {
	test("show only that reader's events", INTEGRATION, async ({ database }) => {
		const { alice, bob, storyId } = await seedReaders(database);
		for (const reader of [alice, bob, alice])
			await insertActivityEvent(database, reader, {
				action: "story.read",
				storyId,
			}).run();

		const events = readerActivityEvents(database, alice);
		const rows = await database
			.with(events)
			.select({ appUserId: events.appUserId })
			.from(events)
			.all();

		expect(rows).toEqual([{ appUserId: alice }, { appUserId: alice }]);
	});

	test(
		"are recorded as the reader's own",
		INTEGRATION,
		async ({ database }) => {
			const { alice, storyId } = await seedReaders(database);

			await insertActivityEvent(database, alice, {
				action: "story.read",
				storyId,
			}).run();

			expect(await database.select().from(activityEvents).all()).toEqual([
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
