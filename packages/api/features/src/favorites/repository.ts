import type {
	HackerNewsStoryRecord,
	ViewedStoryRecord,
} from "@hackerfeed/entity-state/hacker-news";
import { Context, Effect, Layer, Schema, SchemaTransformation } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import type { Fragment } from "effect/sql/Statement";
import { recordActivity } from "../activity/events";
import { DateFromTimestamp, lastStoryViews } from "../activity/last-viewed";
import { insertMissingStory, upsertStory } from "../hacker-news/repository";

const UnixSecondsFromIso = Schema.String.pipe(
	Schema.decodeTo(
		Schema.Int,
		SchemaTransformation.transform({
			decode: (value) => Math.floor(Date.parse(value) / 1_000),
			encode: (seconds) => new Date(seconds * 1_000).toISOString(),
		}),
	),
);

const decodeListedStories = Schema.decodeUnknownEffect(
	Schema.mutable(
		Schema.Array(
			Schema.Struct({
				by: Schema.NullOr(Schema.String),
				descendants: Schema.Int,
				id: Schema.Int,
				kids: Schema.fromJsonString(Schema.mutable(Schema.Array(Schema.Int))),
				score: Schema.Int,
				text: Schema.NullOr(Schema.String),
				time: Schema.NullOr(UnixSecondsFromIso),
				title: Schema.NullOr(Schema.String),
				url: Schema.NullOr(Schema.String),
				lastViewedAt: Schema.NullOr(DateFromTimestamp),
			}),
		),
	),
);

type ListedStory = ViewedStoryRecord & { lastViewedAt: Date | null };

export class FavoriteRepository extends Context.Service<
	FavoriteRepository,
	{
		/** The reader's saved stories, newest first. */
		list(appUserId: string): Effect.Effect<ListedStory[]>;
		add(appUserId: string, story: HackerNewsStoryRecord): Effect.Effect<void>;
		/** Saves stories kept on the device, all or none, without logging activity. */
		importLocal(
			appUserId: string,
			stories: readonly HackerNewsStoryRecord[],
		): Effect.Effect<void>;
		remove(appUserId: string, hnStoryId: number): Effect.Effect<void>;
		clear(appUserId: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/FavoriteRepository") {
	static readonly layer = Layer.effect(
		FavoriteRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const insertFavorite = (appUserId: string, hnStoryId: number) => sql`
				INSERT INTO favorites (id, appUserId, storyId)
				SELECT ${crypto.randomUUID()}, ${appUserId}, id FROM stories
				WHERE hnStoryId = ${hnStoryId}
				ON CONFLICT (appUserId, storyId) DO NOTHING`;

			const removeWhere = (appUserId: string, where: Fragment) =>
				sql.batch([
					recordActivity(
						sql,
						appUserId,
						"story.unfavorited",
						sql`storyId FROM favorites WHERE appUserId = ${appUserId} AND ${where}`,
					),
					sql`DELETE FROM favorites WHERE appUserId = ${appUserId} AND ${where}`,
				]);

			return {
				list: Effect.fn("FavoriteRepository.list")(function* (appUserId) {
					const stories = yield* decodeListedStories(
						yield* sql`
							SELECT
								stories.authorUsername AS "by",
								stories.commentCount AS descendants,
								stories.hnStoryId AS id,
								stories.commentIds AS kids,
								stories.score,
								stories.text,
								stories.hnPostedAt AS time,
								stories.title,
								stories.url,
								views.lastViewedAt
							FROM favorites
							INNER JOIN stories ON stories.id = favorites.storyId
							LEFT JOIN ${lastStoryViews(sql, appUserId)} AS views
								ON views.storyId = favorites.storyId
							WHERE favorites.appUserId = ${appUserId}
							ORDER BY favorites.createdAt DESC, favorites.id DESC`,
					);
					return stories.map((story) => ({ ...story, type: "story" as const }));
				}, Effect.orDie),

				add: Effect.fn("FavoriteRepository.add")(function* (appUserId, story) {
					yield* sql.batch([
						upsertStory(sql, story),
						recordActivity(
							sql,
							appUserId,
							"story.favorited",
							sql`id FROM stories
								WHERE hnStoryId = ${story.id} AND id NOT IN (
									SELECT storyId FROM favorites WHERE appUserId = ${appUserId}
								)`,
						),
						insertFavorite(appUserId, story.id),
					]);
				}, Effect.orDie),

				importLocal: Effect.fn("FavoriteRepository.importLocal")(function* (
					appUserId,
					stories,
				) {
					yield* sql.batch(
						stories.flatMap((story) => [
							insertMissingStory(sql, story),
							insertFavorite(appUserId, story.id),
						]),
					);
				}, Effect.orDie),

				remove: Effect.fn("FavoriteRepository.remove")(function* (
					appUserId,
					hnStoryId,
				) {
					yield* removeWhere(
						appUserId,
						sql`storyId IN (SELECT id FROM stories WHERE hnStoryId = ${hnStoryId})`,
					);
				}, Effect.orDie),

				clear: Effect.fn("FavoriteRepository.clear")(function* (appUserId) {
					yield* removeWhere(appUserId, sql`1 = 1`);
				}, Effect.orDie),
			};
		}),
	);
}
