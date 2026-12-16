import {
	createInMemoryDatabase,
	type DatabaseContext,
} from "@hackerfeed/api-pipeline/in-memory";
import { sql } from "drizzle-orm";
import { DEMO_DATE } from "#/demo-data/defaults";
import { fixtureTables } from "#/demo-data/entities";
import { RSS_FETCHED_AT } from "#/demo-data/entities/rss-feeds";

/**
 * Moves the seeded history so it ends today: fixture times are the reader's
 * own wall-clock times on the demo day, stored as UTC like the API does.
 * Times still ahead of now are held at now, so a new view always wins.
 */
function seededHistoryShift(now = new Date()) {
	const today = new Intl.DateTimeFormat("en-CA").format(now);
	const days = Math.round(
		(Date.parse(today) - Date.parse(DEMO_DATE)) / 86_400_000,
	);
	return [`${days} days`, `${now.getTimezoneOffset()} minutes`];
}

export async function createDemoDatabase(): Promise<DatabaseContext> {
	const database = await createInMemoryDatabase();
	for (const [table, rows] of fixtureTables)
		if (rows.length > 0) await database.insert(table).values([...rows]);
	const [days, minutes] = seededHistoryShift();
	await database.run(
		sql`UPDATE activity_events SET "occurredAt" = min(datetime("occurredAt", ${days}, ${minutes}), datetime('now')), "lastUpdatedDate" = min(datetime("lastUpdatedDate", ${days}, ${minutes}), datetime('now'))`,
	);
	const seconds = `${Math.round((Date.now() - Date.parse(RSS_FETCHED_AT)) / 1000)} seconds`;
	const iso = "%Y-%m-%dT%H:%M:%fZ";
	await database.run(
		sql`UPDATE rss_items SET "publishedAt" = strftime(${iso}, "publishedAt", ${seconds}), "fetchedAt" = strftime(${iso}, "fetchedAt", ${seconds})`,
	);
	await database.run(
		sql`UPDATE rss_feeds SET "lastFetchedAt" = strftime(${iso}, "lastFetchedAt", ${seconds}), "createdAt" = strftime(${iso}, "createdAt", ${seconds})`,
	);
	return database;
}
