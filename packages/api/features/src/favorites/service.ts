import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { createStoryRepository } from "../hacker-news/repository";
import { createFavoriteRepository } from "./repository";

export function createFavoriteService(database: DatabaseContext) {
	const favorites = createFavoriteRepository(database);
	const stories = createStoryRepository(database);

	return {
		listFavorites(appUserId: string) {
			return favorites.listFavorites(appUserId);
		},

		async addFavorite(appUserId: string, story: HackerNewsStoryRecord) {
			const sharedStory = await stories.upsert(story);

			return favorites.addFavorite(appUserId, sharedStory.id);
		},

		async importLocalFavorites(
			appUserId: string,
			localStories: HackerNewsStoryRecord[],
		) {
			for (const story of localStories) {
				const sharedStory = await stories.createIfMissing(story);
				await favorites.createFavoriteIfMissing(appUserId, sharedStory.id);
			}
		},

		async removeFavorite(appUserId: string, hnStoryId: number) {
			await favorites.removeFavorite(appUserId, hnStoryId);
		},

		async clearFavorites(appUserId: string) {
			await favorites.clearFavorites(appUserId);
		},
	};
}
