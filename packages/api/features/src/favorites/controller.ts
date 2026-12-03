import { authed } from "@hackerfeed/api-auth";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { StoryRecord } from "../hacker-news/repository";
import { createFavoriteService } from "./service";

function toListedStory({
	story,
	lastViewedAt,
}: {
	story: StoryRecord;
	lastViewedAt: Date | null;
}): HackerNewsStoryRecord & { lastViewedAt: Date | null } {
	return {
		by: story.authorUsername,
		descendants: story.commentCount,
		id: story.hnStoryId,
		kids: story.commentIds,
		score: story.score,
		text: story.text,
		time: story.hnPostedAt
			? Math.floor(story.hnPostedAt.getTime() / 1_000)
			: null,
		title: story.title,
		type: "story",
		url: story.url,
		lastViewedAt,
	};
}

export const favoritesController = {
	list: authed.favorites.list.handler(async ({ context }) => {
		const favorites = await createFavoriteService(
			context.database,
		).listFavorites(context.principal.appUserId);
		return favorites.map(toListedStory);
	}),
	add: authed.favorites.add.handler(async ({ context, input }) => {
		await createFavoriteService(context.database).addFavorite(
			context.principal.appUserId,
			input,
		);
		return input;
	}),
	remove: authed.favorites.remove.handler(({ context, input }) =>
		createFavoriteService(context.database).removeFavorite(
			context.principal.appUserId,
			input.hnStoryId,
		),
	),
	clear: authed.favorites.clear.handler(({ context }) =>
		createFavoriteService(context.database).clearFavorites(
			context.principal.appUserId,
		),
	),
	importLocal: authed.favorites.importLocal.handler(
		async ({ context, input }) => {
			await createFavoriteService(context.database).importLocalFavorites(
				context.principal.appUserId,
				input.stories,
			);
			return input.stories;
		},
	),
};
