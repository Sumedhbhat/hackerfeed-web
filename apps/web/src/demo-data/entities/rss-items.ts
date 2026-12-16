import type { rssItems } from "@hackerfeed/entity-state/tables";
import {
	DEMO_FOLLOWED_FEEDS,
	type DemoFeed,
	type DemoPost,
	postedAt,
	postUrl,
} from "../rss-feeds";
import * as rssFeeds from "./rss-feeds";

const { RSS_FETCHED_AT } = rssFeeds;

export type RssItem = typeof rssItems.$inferSelect;

export const createFrom = (
	feed: DemoFeed,
	post: DemoPost,
	fields: Partial<RssItem> = {},
): RssItem => ({
	id: `${rssFeeds.createFrom(feed).id}-${post.slug}`,
	feedId: rssFeeds.createFrom(feed).id,
	guid: postUrl(feed, post),
	title: post.title,
	url: postUrl(feed, post),
	summary: post.summary,
	author: post.author ?? null,
	publishedAt: postedAt(post, Date.parse(RSS_FETCHED_AT)).toISOString(),
	fetchedAt: RSS_FETCHED_AT,
	...fields,
});

export const rows: RssItem[] = DEMO_FOLLOWED_FEEDS.flatMap((feed) =>
	feed.posts.map((post) => createFrom(feed, post)),
);
