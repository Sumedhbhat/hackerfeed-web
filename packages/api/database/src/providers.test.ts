import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { afterAll, describe, expect, test } from "vitest";
import { layerD1 } from "./client";
import { createInMemoryDatabase } from "./in-memory";
import { startLocalD1 } from "./testing/local-d1";

declare module "vitest" {
	interface TestTags {
		integration: "integration";
	}
}

const INTEGRATION = { tags: ["integration" as const] };
const SQLITE_TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

let localD1: ReturnType<typeof startLocalD1> | undefined;
afterAll(async () => (await localD1)?.close());

const providers: [string, () => Promise<Layer.Layer<SqlClient>>][] = [
	[
		"local D1",
		async () => {
			localD1 ??= startLocalD1();
			const d1 = await localD1;
			await d1.wipe();
			return layerD1(d1.database.$client);
		},
	],
	[
		"in-memory SQLite",
		async () => Layer.succeed(SqlClient, await createInMemoryDatabase()),
	],
];

const addReader = (sql: SqlClient, id: string) =>
	sql`INSERT INTO app_users ${sql.insert({ id, workosUserId: `user_${id}` })}`;
const addStory = (sql: SqlClient, id: string, hnStoryId: number) =>
	sql`INSERT INTO stories ${sql.insert({ id, hnStoryId, title: null })}`;
const count = (sql: SqlClient, table: string) =>
	Effect.map(
		sql<{ total: number }>`SELECT count(*) AS total FROM ${sql(table)}`,
		([row]) => row?.total,
	);

describe.for(providers)("%s", ([, open]) => {
	const run = async <A, E>(use: (sql: SqlClient) => Effect.Effect<A, E>) =>
		Effect.runPromise(SqlClient.use(use).pipe(Effect.provide(await open())));

	test(
		"returns rows as objects, with nulls and column defaults",
		INTEGRATION,
		async () => {
			const rows = await run((sql) =>
				Effect.gen(function* () {
					yield* addReader(sql, "a");
					yield* addStory(sql, "s", 1);
					yield* sql`INSERT INTO favorites ${sql.insert({ id: "f", appUserId: "a", storyId: "s" })}`;
					return yield* sql`
						SELECT stories.id AS storyId, title, score, commentIds, createdAt
						FROM favorites INNER JOIN stories ON stories.id = storyId`;
				}),
			);

			expect(rows).toEqual([
				{
					storyId: "s",
					title: null,
					score: 0,
					commentIds: "[]",
					createdAt: expect.stringMatching(SQLITE_TIMESTAMP),
				},
			]);
		},
	);

	test("upserts, and returns the written row", INTEGRATION, async () => {
		const save = (sql: SqlClient, title: string) => sql`
			INSERT INTO stories ${sql.insert({ id: title, hnStoryId: 1, title })}
			ON CONFLICT (hnStoryId) DO UPDATE SET ${sql.update({ title })}
			RETURNING id, title`;

		const rows = await run((sql) =>
			Effect.andThen(save(sql, "first"), save(sql, "second")),
		);

		expect(rows).toEqual([{ id: "first", title: "second" }]);
	});

	test(
		"batch returns each statement's rows, in order",
		INTEGRATION,
		async () => {
			const results = await run((sql) =>
				sql.batch([
					addReader(sql, "a"),
					sql`SELECT id FROM app_users`,
					sql`SELECT 1 AS one`,
				]),
			);

			expect(results).toEqual([[], [{ id: "a" }], [{ one: 1 }]]);
		},
	);

	test(
		"a failing batch rolls back every statement before it",
		INTEGRATION,
		async () => {
			const result = await run((sql) =>
				Effect.gen(function* () {
					yield* addStory(sql, "kept", 1);
					const failure = yield* Effect.flip(
						sql.batch([addReader(sql, "a"), addStory(sql, "duplicate", 1)]),
					);
					const readers = yield* count(sql, "app_users");
					yield* addReader(sql, "b");
					return {
						tag: failure._tag,
						readers,
						after: yield* count(sql, "app_users"),
					};
				}),
			);

			expect(result).toEqual({ tag: "SqlError", readers: 0, after: 1 });
		},
	);

	test("enforces foreign keys and cascades deletes", INTEGRATION, async () => {
		const result = await run((sql) =>
			Effect.gen(function* () {
				yield* addStory(sql, "s", 1);
				const favorite = sql`INSERT INTO favorites ${sql.insert({ id: "f", appUserId: "a", storyId: "s" })}`;
				const failure = yield* Effect.flip(favorite);
				yield* addReader(sql, "a");
				yield* favorite;
				yield* sql`DELETE FROM app_users WHERE id = 'a'`;
				return { tag: failure._tag, left: yield* count(sql, "favorites") };
			}),
		);

		expect(result).toEqual({ tag: "SqlError", left: 0 });
	});
});
