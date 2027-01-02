import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { RSS_FEED_LIMIT } from "@hackerfeed/entity-state/rss-feeds";
import { NotFoundError } from "../errors";
import { type FeedFetch, fetchFeed } from "./client";
import { createRssFeedRepository } from "./repository";

const PREVIEW_ITEMS = 3;

export class RssFeedNotFoundError extends NotFoundError {
	constructor() {
		super("RSS feed not found");
	}
}

function canonicalUrl(url: string) {
	return new URL(url).href;
}

export function createRssFeedService(
	database: DatabaseContext,
	fetchImpl?: FeedFetch,
) {
	const feeds = createRssFeedRepository(database);

	return {
		listFeeds(appUserId: string) {
			return feeds.listFeeds(appUserId);
		},

		listItems(appUserId: string) {
			return feeds.listItems(appUserId);
		},

		async verify(url: string) {
			const feedUrl = canonicalUrl(url);
			const result = await fetchFeed(feedUrl, fetchImpl);
			if (!result.ok) return result;
			const { title, siteUrl, description, items } = result.feed;
			return {
				ok: true as const,
				preview: {
					url: feedUrl,
					title,
					siteUrl,
					description,
					itemCount: items.length,
					latestItems: items
						.slice(0, PREVIEW_ITEMS)
						.map(({ title, url, publishedAt }) => ({
							title,
							url,
							publishedAt,
						})),
				},
			};
		},

		async add(appUserId: string, url: string) {
			const feedUrl = canonicalUrl(url);
			if (await feeds.findFeedByUrl(appUserId, feedUrl))
				return { ok: false as const, problem: "already_added" as const };
			if ((await feeds.countFeeds(appUserId)) >= RSS_FEED_LIMIT)
				return { ok: false as const, problem: "feed_limit" as const };

			const result = await fetchFeed(feedUrl, fetchImpl);
			if (!result.ok) return result;

			const feedId = await feeds.addFeed(appUserId, feedUrl, result.feed);
			const feed = await feeds.findFeed(appUserId, feedId);
			if (!feed) throw new Error("D1 RSS feed insert failed");
			return { ok: true as const, feed };
		},

		async refresh(appUserId: string, feedId: string) {
			const feed = await feeds.findFeed(appUserId, feedId);
			if (!feed) throw new RssFeedNotFoundError();

			const result = await fetchFeed(feed.url, fetchImpl);
			try {
				if (result.ok) await feeds.saveFetch(feed.id, result.feed);
				else await feeds.saveProblem(feed.id, result.problem);
			} catch (error) {
				// Removed while it was being fetched: its items can't be saved.
				if (!(await feeds.findFeed(appUserId, feedId)))
					throw new RssFeedNotFoundError();
				throw error;
			}

			const refreshed = await feeds.findFeed(appUserId, feedId);
			if (!refreshed) throw new RssFeedNotFoundError();
			return refreshed;
		},

		async setEnabled(appUserId: string, feedId: string, enabled: boolean) {
			await feeds.setEnabled(appUserId, feedId, enabled);
			const feed = await feeds.findFeed(appUserId, feedId);
			if (!feed) throw new RssFeedNotFoundError();
			return feed;
		},

		removeFeed(appUserId: string, feedId: string) {
			return feeds.removeFeed(appUserId, feedId);
		},
	};
}
