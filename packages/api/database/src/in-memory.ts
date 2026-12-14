/// <reference path="./sql-js.d.ts" />
import * as schema from "@hackerfeed/entity-state/tables";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import type { Database, SqlValue } from "sql.js";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import type { DatabaseContext } from "./client";
import { migrations } from "./migrations";

let sqlJs: ReturnType<typeof initSqlJs> | undefined;

function execute(
	sqlite: Database,
	sql: string,
	params: SqlValue[],
	method: "run" | "all" | "values" | "get",
) {
	const statement = sqlite.prepare(sql, params);
	try {
		const rows: SqlValue[][] = [];
		while (statement.step()) rows.push(statement.get());
		// Drizzle reads `rows: undefined` from get as "no row", as D1 returns.
		return { rows: method === "get" ? rows[0] : rows };
	} finally {
		statement.free();
	}
}

/**
 * A new, empty database with every migration applied, held in memory by
 * SQLite compiled to WebAssembly. A batch runs in one transaction, so it is
 * all-or-nothing as on D1.
 */
export async function createInMemoryDatabase(): Promise<DatabaseContext> {
	sqlJs ??= initSqlJs();
	const sqlite = new (await sqlJs).Database();
	sqlite.exec("PRAGMA foreign_keys = ON;");
	for (const migration of migrations) sqlite.exec(migration);

	return drizzle(
		async (sql, params, method) => execute(sqlite, sql, params, method),
		async (queries) => {
			sqlite.exec("BEGIN");
			try {
				const results = queries.map(({ sql, params, method }) =>
					execute(sqlite, sql, params, method),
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
}
