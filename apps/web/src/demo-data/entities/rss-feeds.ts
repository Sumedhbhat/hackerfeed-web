import type { rssFeeds } from "@hackerfeed/entity-state/tables";
import { isoAt } from "../defaults";
import { DEMO_FOLLOWED_FEEDS, type DemoFeed } from "../rss-feeds";
import { demoUser } from "./app-users";

export type RssFeed = typeof rssFeeds.$inferSelect;

/** When the demo feeds were last fetched; the demo database moves it to now. */
export const RSS_FETCHED_AT = isoAt("12:00:00");

export const createFrom = (
	feed: DemoFeed,
	fields: Partial<RssFeed> = {},
): RssFeed => ({
	id: `rss-${feed.name.toLowerCase().replace(/\W+/g, "-")}`,
	appUserId: demoUser.id,
	url: feed.url,
	title: feed.name,
	siteUrl: feed.site,
	description: feed.description,
	lastFetchedAt: RSS_FETCHED_AT,
	lastProblem: null,
	enabled: true,
	createdAt: RSS_FETCHED_AT,
	...fields,
});

export const rows: RssFeed[] = DEMO_FOLLOWED_FEEDS.map((feed) =>
	createFrom(feed),
);
