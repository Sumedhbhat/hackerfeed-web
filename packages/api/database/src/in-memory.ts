/// <reference path="./sql-js.d.ts" />
import { Effect } from "effect";
import { Reactivity } from "effect/reactivity";
import { SqlClient, SqlError, Statement } from "effect/sql";
import type { Connection } from "effect/sql/SqlConnection";
import type { Database, SqlValue } from "sql.js";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import { migrations } from "./migrations";

let sqlJs: ReturnType<typeof initSqlJs> | undefined;

function readRows<Row>(
	sqlite: Database,
	sql: string,
	params: readonly unknown[],
	rowMode: "object" | "array",
) {
	const statement = sqlite.prepare(sql, params as SqlValue[]);
	try {
		const rows: Row[] = [];
		while (statement.step())
			rows.push(
				(rowMode === "object"
					? statement.getAsObject()
					: statement.get()) as Row,
			);
		return rows;
	} finally {
		statement.free();
	}
}

const attempt = <A>(run: () => A) =>
	Effect.try({
		try: run,
		catch: (cause) =>
			new SqlError.SqlError({
				reason: SqlError.classifySqliteError(cause, {
					message: "Failed to execute statement",
					operation: "execute",
				}),
			}),
	});

function createConnection(sqlite: Database): Connection {
	const execute: Connection["execute"] = (sql, params, transformRows) =>
		attempt(() => {
			const rows = readRows<object>(sqlite, sql, params, "object");
			return transformRows ? transformRows(rows) : rows;
		});
	const executeValues: Connection["executeValues"] = (sql, params) =>
		attempt(() => readRows<unknown[]>(sqlite, sql, params, "array"));

	return {
		execute,
		executeUnprepared: execute,
		executeRaw: (sql, params) => execute(sql, params, undefined),
		executeValues,
		executeValuesUnprepared: executeValues,
		executeStream: () => {
			throw new Error("The in-memory database does not stream");
		},
		executeBatch: (statements) =>
			attempt(() => {
				sqlite.exec("BEGIN");
				try {
					const results = statements.map(([sql, params]) =>
						readRows<object>(sqlite, sql, params, "object"),
					);
					sqlite.exec("COMMIT");
					return results;
				} catch (error) {
					sqlite.exec("ROLLBACK");
					throw error;
				}
			}),
	};
}

/**
 * A new, empty database with every migration applied, held in memory by
 * SQLite compiled to WebAssembly. As on D1, a batch is all-or-nothing.
 */
export async function createInMemoryDatabase(): Promise<SqlClient.SqlClient> {
	sqlJs ??= initSqlJs();
	const sqlite = new (await sqlJs).Database();
	sqlite.exec("PRAGMA foreign_keys = ON;");
	for (const migration of migrations) sqlite.exec(migration);

	return Effect.runPromise(
		SqlClient.make({
			driver: "sql.js",
			acquirer: Effect.succeed(createConnection(sqlite)),
			compiler: Statement.makeCompilerSqlite(),
			spanAttributes: [["db.system.name", "sqlite"]],
		}).pipe(Effect.provide(Reactivity.layer)),
	);
}
