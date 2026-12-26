import type { SqlClient } from "effect/sql/SqlClient";

/** A list to use after `IN`, sent as one parameter because D1 binds at most 100 per statement. */
export const listOf = (sql: SqlClient, values: readonly string[]) =>
	sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`;
