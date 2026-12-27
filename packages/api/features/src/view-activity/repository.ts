import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type {
	PaperViewAction,
	StoryLastViewed,
	StoryViewAction,
} from "@hackerfeed/entity-state/view-activity";
import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { recordActivity } from "../activity/events";
import { DateFromTimestamp, lastStoryViews } from "../activity/last-viewed";
import { upsertStory } from "../hacker-news/repository";
import { rowDecoder } from "../sql";

const decodeLastViews = rowDecoder({
	hnStoryId: Schema.Int,
	lastViewedAt: DateFromTimestamp,
});

export class ViewActivityRepository extends Context.Service<
	ViewActivityRepository,
	{
		recordStoryView(
			appUserId: string,
			story: HackerNewsStoryRecord,
			action: StoryViewAction,
		): Effect.Effect<void>;
		listStoriesLastViewed(
			appUserId: string,
			hnStoryIds: readonly number[],
		): Effect.Effect<StoryLastViewed[]>;
		recordPaperView(
			appUserId: string,
			paperId: string,
			action: PaperViewAction,
		): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/ViewActivityRepository") {
	static readonly layer = Layer.effect(
		ViewActivityRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			return {
				recordStoryView: Effect.fn("ViewActivityRepository.recordStoryView")(
					function* (appUserId, story, action) {
						yield* sql.batch([
							upsertStory(sql, story),
							recordActivity(
								sql,
								appUserId,
								`story.${action}`,
								sql`id FROM stories WHERE hnStoryId = ${story.id}`,
							),
						]);
					},
					Effect.orDie,
				),

				listStoriesLastViewed: Effect.fn(
					"ViewActivityRepository.listStoriesLastViewed",
				)(function* (appUserId, hnStoryIds) {
					if (hnStoryIds.length === 0) return [];

					const views = lastStoryViews(
						sql,
						appUserId,
						sql`storyId IN (SELECT id FROM stories WHERE ${sql.in("hnStoryId", hnStoryIds)})`,
					);
					return yield* decodeLastViews(
						yield* sql`
							SELECT stories.hnStoryId, views.lastViewedAt
							FROM stories
							INNER JOIN ${views} AS views ON views.storyId = stories.id`,
					);
				}, Effect.orDie),

				recordPaperView: Effect.fn("ViewActivityRepository.recordPaperView")(
					function* (appUserId, paperId, action) {
						yield* recordActivity(
							sql,
							appUserId,
							`paper.${action}`,
							sql`id FROM hf_papers WHERE id = ${paperId}`,
						);
					},
					Effect.orDie,
				),
			};
		}),
	);
}
