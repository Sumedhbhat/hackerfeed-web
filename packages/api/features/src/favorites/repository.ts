import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	favorites as favoritesTable,
	stories as storiesTable,
} from "@hackerfeed/entity-state/tables";
import { and, desc, eq, inArray, notExists, type SQL } from "drizzle-orm";
import {
	activityEventSelection,
	insertActivityEventsFrom,
} from "../activity/events";
import {
	lastStoryViews,
	parseActivityTimestamp,
} from "../activity/last-viewed";
import { type StoryRecord, toStoryRecord } from "../hacker-news/repository";

type FavoriteRow = typeof favoritesTable.$inferSelect;

type FavoriteRecord = {
	id: string;
	appUserId: string;
	storyId: string;
	createdAt: Date;
};

type ListedFavoriteRecord = FavoriteRecord & {
	story: StoryRecord;
	lastViewedAt: Date | null;
};

function mapFavoriteRow(row: FavoriteRow): FavoriteRecord {
	return {
		...row,
		createdAt: new Date(row.createdAt),
	};
}

async function getFavorite(
	database: DatabaseContext,
	appUserId: string,
	storyId: string,
) {
	const [favorite] = await database
		.select()
		.from(favoritesTable)
		.where(
			and(
				eq(favoritesTable.appUserId, appUserId),
				eq(favoritesTable.storyId, storyId),
			),
		)
		.limit(1)
		.all();

	return favorite;
}

export function createFavoriteRepository(database: DatabaseContext) {
	async function removeFavorites(appUserId: string, where: SQL | undefined) {
		await database.batch([
			insertActivityEventsFrom(
				database,
				database
					.select(
						activityEventSelection(appUserId, "story.unfavorited", {
							storyId: favoritesTable.storyId,
						}),
					)
					.from(favoritesTable)
					.where(where),
			),
			database.delete(favoritesTable).where(where),
		]);
	}

	async function getSavedFavorite(appUserId: string, storyId: string) {
		const favorite = await getFavorite(database, appUserId, storyId);
		if (!favorite) {
			throw new Error("D1 favorite upsert failed");
		}

		return mapFavoriteRow(favorite);
	}

	return {
		async addFavorite(appUserId: string, storyId: string) {
			const recordEvent = insertActivityEventsFrom(
				database,
				database
					.select(
						activityEventSelection(appUserId, "story.favorited", {
							storyId: storiesTable.id,
						}),
					)
					.from(storiesTable)
					.where(
						and(
							eq(storiesTable.id, storyId),
							notExists(
								database
									.select({ id: favoritesTable.id })
									.from(favoritesTable)
									.where(
										and(
											eq(favoritesTable.appUserId, appUserId),
											eq(favoritesTable.storyId, storyId),
										),
									),
							),
						),
					),
			);
			const insertFavorite = database
				.insert(favoritesTable)
				.values({ appUserId, storyId })
				.onConflictDoNothing({
					target: [favoritesTable.appUserId, favoritesTable.storyId],
				});

			await database.batch([recordEvent, insertFavorite]);

			return getSavedFavorite(appUserId, storyId);
		},

		async createFavoriteIfMissing(appUserId: string, storyId: string) {
			await database
				.insert(favoritesTable)
				.values({ appUserId, storyId })
				.onConflictDoNothing({
					target: [favoritesTable.appUserId, favoritesTable.storyId],
				})
				.run();

			return getSavedFavorite(appUserId, storyId);
		},

		async removeFavorite(appUserId: string, hnStoryId: number) {
			const storyIds = database
				.select({ id: storiesTable.id })
				.from(storiesTable)
				.where(eq(storiesTable.hnStoryId, hnStoryId));

			await removeFavorites(
				appUserId,
				and(
					eq(favoritesTable.appUserId, appUserId),
					inArray(favoritesTable.storyId, storyIds),
				),
			);
		},

		async clearFavorites(appUserId: string) {
			await removeFavorites(appUserId, eq(favoritesTable.appUserId, appUserId));
		},

		async listFavorites(appUserId: string) {
			const lastViews = lastStoryViews(database, appUserId);
			const rows = await database
				.select({
					favorite: favoritesTable,
					story: storiesTable,
					lastViewedAt: lastViews.lastViewedAt,
				})
				.from(favoritesTable)
				.innerJoin(storiesTable, eq(storiesTable.id, favoritesTable.storyId))
				.leftJoin(lastViews, eq(lastViews.storyId, favoritesTable.storyId))
				.where(eq(favoritesTable.appUserId, appUserId))
				.orderBy(desc(favoritesTable.createdAt), desc(favoritesTable.id))
				.all();

			return rows.map(
				(row): ListedFavoriteRecord => ({
					...mapFavoriteRow(row.favorite),
					story: toStoryRecord(row.story),
					lastViewedAt: row.lastViewedAt
						? parseActivityTimestamp(row.lastViewedAt)
						: null,
				}),
			);
		},
	};
}

export type FavoriteRepository = ReturnType<typeof createFavoriteRepository>;
