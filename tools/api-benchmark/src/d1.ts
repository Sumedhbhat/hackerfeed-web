import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	DatabaseSync,
	type SQLInputValue,
	type StatementSync,
} from "node:sqlite";

/** A D1 binding over in-process SQLite, migrated from `checkout` and seeded. */
export function openD1(checkout: string) {
	const sqlite = new DatabaseSync(":memory:");
	const migrations = join(checkout, "packages/api/database/migrations");
	for (const file of globSync("*.sql", { cwd: migrations }).sort())
		sqlite.exec(readFileSync(join(migrations, file), "utf8"));
	sqlite.exec(readFileSync(join(import.meta.dirname, "seed.sql"), "utf8"));

	// D1 keeps compiled statements too, outside the Worker's CPU time.
	const statements = new Map<string, StatementSync>();
	const compile = (query: string, asArrays: boolean) => {
		const key = `${asArrays} ${query}`;
		let statement = statements.get(key);
		if (!statement) {
			statement = sqlite.prepare(query);
			statement.setReturnArrays(asArrays);
			statements.set(key, statement);
		}
		return statement;
	};

	const prepare = (query: string, values: SQLInputValue[] = []) => {
		const all = () => ({
			success: true,
			results: compile(query, false).all(...values),
			meta: {},
		});
		return {
			bind: (...bound: SQLInputValue[]) => prepare(query, bound),
			all: async () => all(),
			first: async () => all().results[0] ?? null,
			run: async () => all(),
			raw: async () => compile(query, true).all(...values),
			allNow: all,
		};
	};

	return {
		prepare,
		exec: async (query: string) => sqlite.exec(query),
		async batch(batched: ReturnType<typeof prepare>[]) {
			sqlite.exec("BEGIN");
			const results = batched.map((statement) => statement.allNow());
			sqlite.exec("COMMIT");
			return results;
		},
	};
}
