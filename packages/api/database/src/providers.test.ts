import {
	appUsers,
	favorites,
	hfAuthors,
	stories,
	userPreferences,
} from "@hackerfeed/entity-state/tables";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, expectTypeOf, test } from "vitest";
import { createDatabaseContext, type DatabaseContext } from "./client";
import { createInMemoryDatabase } from "./in-memory";
import { startLocalD1 } from "./testing/local-d1";

declare module "vitest" {
	interface TestTags {
		integration: "integration";
	}
}

const INTEGRATION = { tags: ["integration" as const] };
const SQLITE_TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const NOW = "2026-06-15T00:00:00.000Z";

let localD1: ReturnType<typeof startLocalD1> | undefined;
afterAll(async () => (await localD1)?.close());

const providers: [string, () => Promise<DatabaseContext>][] = [
	[
		"local D1",
		async () => {
			localD1 ??= startLocalD1();
			const d1 = await localD1;
			await d1.wipe();
			return createDatabaseContext(d1.binding);
		},
	],
	["in-memory SQLite", createInMemoryDatabase],
];

test("the shared type leaves out the calls the two drivers answer differently", () => {
	expectTypeOf<DatabaseContext>().not.toHaveProperty("all");
	expectTypeOf<DatabaseContext>().not.toHaveProperty("get");
	expectTypeOf<DatabaseContext>().not.toHaveProperty("transaction");
});

describe.for(providers)("%s", ([, open]) => {
	test(
		"maps inserted and selected rows, column defaults and modes included",
		INTEGRATION,
		async () => {
			const database = await open();
			const [reader] = await database
				.insert(appUsers)
				.values({ workosUserId: "user_1" })
				.returning()
				.all();
			const [story] = await database
				.insert(stories)
				.values({ hnStoryId: 1, title: "Show HN" })
				.returning()
				.all();
			await database
				.insert(hfAuthors)
				.values([
					{
						hfAuthorId: "a1",
						name: "Ada",
						hidden: true,
						createdAt: NOW,
						updatedAt: NOW,
					},
					{ hfAuthorId: "a2", name: "Alan", createdAt: NOW, updatedAt: NOW },
				])
				.run();

			expect(reader).toEqual({
				id: expect.any(String),
				workosUserId: "user_1",
			});
			expect(story).toEqual({
				id: expect.any(String),
				hnStoryId: 1,
				title: "Show HN",
				url: null,
				text: null,
				score: 0,
				hnPostedAt: null,
				authorUsername: null,
				commentCount: 0,
				commentIds: "[]",
			});
			expect(
				await database
					.select({ name: hfAuthors.name, hidden: hfAuthors.hidden })
					.from(hfAuthors)
					.orderBy(hfAuthors.name)
					.all(),
			).toEqual([
				{ name: "Ada", hidden: true },
				{ name: "Alan", hidden: false },
			]);
			const [favorite] = await database
				.insert(favorites)
				.values({ appUserId: reader.id, storyId: story.id })
				.returning()
				.all();
			expect(favorite.createdAt).toMatch(SQLITE_TIMESTAMP);
		},
	);

	test(
		"get and findFirst return the first row, or undefined when none match",
		INTEGRATION,
		async () => {
			const database = await open();
			await database.insert(appUsers).values({ workosUserId: "user_1" }).run();

			expect(
				await database
					.select({ workosUserId: appUsers.workosUserId })
					.from(appUsers)
					.get(),
			).toEqual({ workosUserId: "user_1" });
			expect(
				await database
					.select()
					.from(appUsers)
					.where(eq(appUsers.workosUserId, "nobody"))
					.get(),
			).toBeUndefined();
			expect(
				await database.query.appUsers.findFirst({
					where: eq(appUsers.workosUserId, "user_1"),
					columns: { workosUserId: true },
				}),
			).toEqual({ workosUserId: "user_1" });
			expect(
				await database.query.appUsers.findFirst({
					where: eq(appUsers.workosUserId, "nobody"),
				}),
			).toBeUndefined();
		},
	);

	test(
		"values and $count read positional rows and counts",
		INTEGRATION,
		async () => {
			const database = await open();
			await database
				.insert(stories)
				.values([{ hnStoryId: 2 }, { hnStoryId: 1 }])
				.run();

			expect(
				await database
					.select({ hnStoryId: stories.hnStoryId, score: stories.score })
					.from(stories)
					.orderBy(stories.hnStoryId)
					.values(),
			).toEqual([
				[1, 0],
				[2, 0],
			]);
			expect(await database.$count(stories)).toBe(2);
			expect(await database.$count(stories, eq(stories.hnStoryId, 2))).toBe(1);
		},
	);

	test("upserts with onConflictDoUpdate", INTEGRATION, async () => {
		const database = await open();
		const [reader] = await database
			.insert(appUsers)
			.values({ workosUserId: "user_1" })
			.returning()
			.all();
		const save = (mode: "light" | "dark") =>
			database
				.insert(userPreferences)
				.values({ appUserId: reader.id, mode })
				.onConflictDoUpdate({
					target: userPreferences.appUserId,
					set: { mode, updatedAt: sql`CURRENT_TIMESTAMP` },
				})
				.run();

		await save("light");
		await save("dark");

		expect(
			await database
				.select({ mode: userPreferences.mode })
				.from(userPreferences)
				.all(),
		).toEqual([{ mode: "dark" }]);
	});

	test(
		"batch returns each statement's result, in order",
		INTEGRATION,
		async () => {
			const database = await open();

			const [inserted, written, selected, found] = await database.batch([
				database
					.insert(appUsers)
					.values({ workosUserId: "user_1" })
					.returning(),
				database.insert(stories).values({ hnStoryId: 1 }),
				database
					.select({
						user: sql<string>`${appUsers.id}`.as("user_id"),
						story: sql<string>`${stories.id}`.as("story_id"),
					})
					.from(appUsers)
					.crossJoin(stories),
				database.query.stories.findFirst({ columns: { hnStoryId: true } }),
			]);

			expect(inserted).toEqual([
				{ id: expect.any(String), workosUserId: "user_1" },
			]);
			expectTypeOf(written).toBeUnknown();
			expect(selected).toEqual([
				{ user: inserted[0].id, story: expect.any(String) },
			]);
			expect(found).toEqual({ hnStoryId: 1 });
		},
	);

	test(
		"a failing batch rolls back every statement before it",
		INTEGRATION,
		async () => {
			const database = await open();
			await database
				.insert(stories)
				.values({ hnStoryId: 1, title: "Kept" })
				.run();

			await expect(
				database.batch([
					database.insert(appUsers).values({ workosUserId: "user_1" }),
					database.update(stories).set({ title: "Changed" }),
					database.insert(stories).values({ hnStoryId: 1 }),
				]),
			).rejects.toThrow();

			expect(await database.$count(appUsers)).toBe(0);
			expect(
				await database.select({ title: stories.title }).from(stories).all(),
			).toEqual([{ title: "Kept" }]);
			await database.insert(appUsers).values({ workosUserId: "user_2" }).run();
			expect(await database.$count(appUsers)).toBe(1);
		},
	);

	test("enforces foreign keys and cascades deletes", INTEGRATION, async () => {
		const database = await open();
		const [story] = await database
			.insert(stories)
			.values({ hnStoryId: 1 })
			.returning()
			.all();

		await expect(
			database
				.insert(favorites)
				.values({ appUserId: crypto.randomUUID(), storyId: story.id })
				.run(),
		).rejects.toThrow();

		const [reader] = await database
			.insert(appUsers)
			.values({ workosUserId: "user_1" })
			.returning()
			.all();
		await database
			.insert(favorites)
			.values({ appUserId: reader.id, storyId: story.id })
			.run();
		await database.delete(appUsers).where(eq(appUsers.id, reader.id)).run();

		expect(await database.$count(favorites)).toBe(0);
	});
});
