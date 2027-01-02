import {
	createInMemoryDatabase,
	type DatabaseContext,
} from "@hackerfeed/api-pipeline/in-memory";
import { sql } from "drizzle-orm";
import { DEMO_DATE } from "#/demo-data/defaults";
import { fixtureTables } from "#/demo-data/entities";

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
	await database.run(
		sql`UPDATE interest_alerts SET "createdAt" = min(datetime("createdAt", ${days}, ${minutes}), datetime('now')), "postedAt" = min(datetime("postedAt", ${days}, ${minutes}), datetime('now')), "openedAt" = min(datetime("openedAt", ${days}, ${minutes}), datetime('now'))`,
	);
	await database.run(
		sql`UPDATE notifications SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', min(datetime("createdAt", ${days}, ${minutes}), datetime('now'))), "readAt" = CASE WHEN "readAt" IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', min(datetime("readAt", ${days}, ${minutes}), datetime('now'))) END WHERE "kind" = 'story_alert'`,
	);
	await database.run(
		sql`UPDATE interest_alert_settings SET "lastCheckedAt" = min(datetime("lastCheckedAt", ${days}, ${minutes}), datetime('now'))`,
	);
	return database;
}
