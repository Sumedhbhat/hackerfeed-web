import type { DatabaseContext } from "@hackerfeed/backend/database/client";
import { migrations } from "@hackerfeed/backend/database/migrations";
import * as schema from "@hackerfeed/entity-state/tables";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import type { Database } from "sql.js";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import { fixtureTables } from "#/demo-data/database";
import { DEMO_DATE } from "#/demo-data/defaults";

type Method = "run" | "all" | "values" | "get";

function query(
	sqlite: Database,
	sql: string,
	params: unknown[],
	method: Method,
) {
	const statement = sqlite.prepare(sql);
	try {
		statement.bind(params as never[]);
		if (method === "run") {
			statement.step();
			return { rows: [] };
		}
		const rows: unknown[][] = [];
		while (statement.step()) rows.push(statement.get());
		return { rows: method === "get" ? (rows[0] ?? []) : rows };
	} finally {
		statement.free();
	}
}

/**
 * Moves the seeded history so it ends today: fixture times are the reader's
 * own wall-clock times on the snapshot's day, stored as UTC like the API does.
 */
function seededHistoryShift(now = new Date()) {
	const today = new Intl.DateTimeFormat("en-CA").format(now);
	const days = Math.round(
		(Date.parse(today) - Date.parse(DEMO_DATE)) / 86_400_000,
	);
	return [`${days} days`, `${now.getTimezoneOffset()} minutes`];
}

/**
 * The app's database in the browser: every migration applied to an
 * in-memory SQLite, filled with the demo fixtures. A reload starts it fresh.
 */
export async function createDemoDatabase(): Promise<DatabaseContext> {
	const SQL = await initSqlJs();
	const sqlite = new SQL.Database();
	sqlite.exec("PRAGMA foreign_keys = ON;");
	for (const migration of migrations) sqlite.exec(migration);

	const database = drizzle(
		async (statement, params, method) =>
			query(sqlite, statement, params, method),
		async (batch) => {
			sqlite.exec("BEGIN");
			try {
				const results = batch.map(({ sql: statement, params, method }) =>
					query(sqlite, statement, params, method),
				);
				sqlite.exec("COMMIT");
				return results;
			} catch (error) {
				sqlite.exec("ROLLBACK");
				throw error;
			}
		},
		{ schema },
	);

	for (const [table, rows] of fixtureTables)
		if (rows.length > 0) await database.insert(table).values([...rows]);
	const [days, minutes] = seededHistoryShift();
	const { activityEvents } = schema;
	await database.update(activityEvents).set({
		occurredAt: sql`datetime(${activityEvents.occurredAt}, ${days}, ${minutes})`,
		lastUpdatedDate: sql`datetime(${activityEvents.lastUpdatedDate}, ${days}, ${minutes})`,
	});
	return database;
}
