import { createInMemoryDatabase } from "@hackerfeed/api-pipeline/in-memory";
import { getTableName } from "drizzle-orm";
import { Effect } from "effect";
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

export async function createDemoDatabase() {
	const sql = await createInMemoryDatabase();
	const [days, minutes] = seededHistoryShift();
	await Effect.runPromise(
		sql.batch([
			...fixtureTables.flatMap(([table, rows]) =>
				rows.map(
					(row) =>
						sql`INSERT INTO ${sql(getTableName(table))} ${sql.insert(row)}`,
				),
			),
			sql`
				UPDATE activity_events SET
					occurredAt = min(datetime(occurredAt, ${days}, ${minutes}), datetime('now')),
					lastUpdatedDate = min(datetime(lastUpdatedDate, ${days}, ${minutes}), datetime('now'))`,
		]),
	);
	return sql;
}
