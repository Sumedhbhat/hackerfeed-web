import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	RSS_ITEMS_PER_FEED,
	type RssFeed,
	type RssFeedProblem,
	type RssItem,
	rssFeedProblemSchema,
} from "@hackerfeed/entity-state/rss-feeds";
import { rssFeeds, rssItems } from "@hackerfeed/entity-state/tables";
import { and, count, desc, eq, lte, type SQL, sql } from "drizzle-orm";
import type { ParsedFeed, ParsedItem } from "./parse";

const STORED_ITEMS_PER_FEED = 100;
// D1 binds at most 100 parameters per statement; an item row takes 9.
const ITEMS_PER_INSERT = 10;

const itemSortKey = sql<string>`coalesce(${rssItems.publishedAt}, ${rssItems.fetchedAt})`;

function excluded(column: string) {
	return sql.raw(`excluded."${column}"`);
}

function chunk<T>(values: T[], size: number): T[][] {
	const chunks: T[][] = [];
	for (let index = 0; index < values.length; index += size)
		chunks.push(values.slice(index, index + size));
	return chunks;
}

function toProblem(value: string | null): RssFeedProblem | null {
	const parsed = rssFeedProblemSchema.safeParse(value);
	return parsed.success ? parsed.data : null;
}

export function createRssFeedRepository(database: DatabaseContext) {
	async function selectFeeds(appUserId: string, where?: SQL) {
		const rows = await database
			.select({
				feed: rssFeeds,
				itemCount: count(rssItems.id),
			})
			.from(rssFeeds)
			.leftJoin(rssItems, eq(rssItems.feedId, rssFeeds.id))
			.where(and(eq(rssFeeds.appUserId, appUserId), where))
			.groupBy(rssFeeds.id)
			.orderBy(desc(rssFeeds.createdAt), desc(rssFeeds.id))
			.all();

		return rows.map(
			({ feed, itemCount }): RssFeed => ({
				id: feed.id,
				url: feed.url,
				title: feed.title,
				siteUrl: feed.siteUrl,
				description: feed.description,
				itemCount,
				lastFetchedAt: new Date(feed.lastFetchedAt),
				lastProblem: toProblem(feed.lastProblem),
				enabled: feed.enabled,
				createdAt: new Date(feed.createdAt),
			}),
		);
	}

	function upsertItems(feedId: string, items: ParsedItem[], fetchedAt: string) {
		return chunk(items, ITEMS_PER_INSERT).map((rows) =>
			database
				.insert(rssItems)
				.values(
					rows.map((item) => ({
						feedId,
						guid: item.guid,
						title: item.title,
						url: item.url,
						summary: item.summary,
						author: item.author,
						publishedAt: item.publishedAt?.toISOString() ?? null,
						fetchedAt,
					})),
				)
				.onConflictDoUpdate({
					target: [rssItems.feedId, rssItems.guid],
					set: {
						title: excluded("title"),
						url: excluded("url"),
						summary: excluded("summary"),
						author: excluded("author"),
						publishedAt: sql`coalesce(${excluded("publishedAt")}, ${rssItems.publishedAt})`,
					},
				}),
		);
	}

	function pruneItems(feedId: string) {
		const kept = database
			.select({ id: rssItems.id })
			.from(rssItems)
			.where(eq(rssItems.feedId, feedId))
			.orderBy(desc(itemSortKey), desc(rssItems.id))
			.limit(STORED_ITEMS_PER_FEED);
		return database
			.delete(rssItems)
			.where(
				and(eq(rssItems.feedId, feedId), sql`${rssItems.id} not in ${kept}`),
			);
	}

	return {
		listFeeds(appUserId: string) {
			return selectFeeds(appUserId);
		},

		async findFeed(appUserId: string, feedId: string) {
			const [feed] = await selectFeeds(appUserId, eq(rssFeeds.id, feedId));
			return feed;
		},

		async findFeedByUrl(appUserId: string, url: string) {
			const [feed] = await selectFeeds(appUserId, eq(rssFeeds.url, url));
			return feed;
		},

		async countFeeds(appUserId: string) {
			const [row] = await database
				.select({ total: count() })
				.from(rssFeeds)
				.where(eq(rssFeeds.appUserId, appUserId))
				.all();
			return row?.total ?? 0;
		},

		async addFeed(appUserId: string, url: string, parsed: ParsedFeed) {
			const id = crypto.randomUUID();
			const now = new Date().toISOString();
			await database.batch([
				database.insert(rssFeeds).values({
					id,
					appUserId,
					url,
					title: parsed.title,
					siteUrl: parsed.siteUrl,
					description: parsed.description,
					lastFetchedAt: now,
					createdAt: now,
				}),
				...upsertItems(id, parsed.items, now),
			]);
			return id;
		},

		async saveFetch(feedId: string, parsed: ParsedFeed) {
			const now = new Date().toISOString();
			await database.batch([
				database
					.update(rssFeeds)
					.set({
						title: parsed.title,
						siteUrl: parsed.siteUrl,
						description: parsed.description,
						lastFetchedAt: now,
						lastProblem: null,
					})
					.where(eq(rssFeeds.id, feedId)),
				...upsertItems(feedId, parsed.items, now),
				pruneItems(feedId),
			]);
		},

		async saveProblem(feedId: string, problem: RssFeedProblem) {
			await database
				.update(rssFeeds)
				.set({ lastProblem: problem, lastFetchedAt: new Date().toISOString() })
				.where(eq(rssFeeds.id, feedId))
				.run();
		},

		async setEnabled(appUserId: string, feedId: string, enabled: boolean) {
			await database
				.update(rssFeeds)
				.set({ enabled })
				.where(and(eq(rssFeeds.appUserId, appUserId), eq(rssFeeds.id, feedId)))
				.run();
		},

		async removeFeed(appUserId: string, feedId: string) {
			await database
				.delete(rssFeeds)
				.where(and(eq(rssFeeds.appUserId, appUserId), eq(rssFeeds.id, feedId)))
				.run();
		},

		/** The newest items of each feed that is switched on, newest first. */
		async listItems(appUserId: string): Promise<RssItem[]> {
			const ranked = database
				.select({
					id: rssItems.id,
					feedId: rssItems.feedId,
					feedTitle: sql<string>`${rssFeeds.title}`.as("feedTitle"),
					title: rssItems.title,
					url: rssItems.url,
					summary: rssItems.summary,
					author: rssItems.author,
					publishedAt: rssItems.publishedAt,
					sortKey: sql<string>`${itemSortKey}`.as("sortKey"),
					rank: sql<number>`row_number() over (partition by ${rssItems.feedId} order by ${itemSortKey} desc, ${rssItems.id} desc)`.as(
						"rank",
					),
				})
				.from(rssItems)
				.innerJoin(rssFeeds, eq(rssFeeds.id, rssItems.feedId))
				.where(
					and(eq(rssFeeds.appUserId, appUserId), eq(rssFeeds.enabled, true)),
				)
				.as("ranked");

			const rows = await database
				.select()
				.from(ranked)
				.where(lte(ranked.rank, RSS_ITEMS_PER_FEED))
				.orderBy(desc(ranked.sortKey), desc(ranked.id))
				.all();

			return rows.map(({ sortKey: _, rank: __, publishedAt, ...item }) => ({
				...item,
				publishedAt: publishedAt ? new Date(publishedAt) : null,
			}));
		},
	};
}
