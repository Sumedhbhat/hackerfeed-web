import { sql } from "drizzle-orm";
import {
	index,
	integer,
	sqliteTable,
	text,
	unique,
} from "drizzle-orm/sqlite-core";
import { uuidPrimaryKey } from "../columns";
import { appUsers } from "../users/tables";

/** A feed one reader follows. Feeds aren't shared: each reader's list is their own. */
export const rssFeeds = sqliteTable(
	"rss_feeds",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		url: text().notNull(),
		title: text().notNull(),
		siteUrl: text(),
		description: text(),
		lastFetchedAt: text().notNull(),
		lastProblem: text(),
		enabled: integer({ mode: "boolean" }).notNull().default(true),
		createdAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [unique().on(table.appUserId, table.url)],
);

export const rssItems = sqliteTable(
	"rss_items",
	{
		id: uuidPrimaryKey(),
		feedId: text()
			.notNull()
			.references(() => rssFeeds.id, { onDelete: "cascade" }),
		guid: text().notNull(),
		title: text().notNull(),
		url: text(),
		summary: text(),
		author: text(),
		publishedAt: text(),
		fetchedAt: text().notNull(),
	},
	(table) => [
		unique().on(table.feedId, table.guid),
		index("rss_items_feed_id_published_at_idx").on(
			table.feedId,
			table.publishedAt,
		),
	],
);
