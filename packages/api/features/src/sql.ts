import { Schema } from "effect";
import type { SqlClient } from "effect/sql/SqlClient";

/** A list to use after `IN`, sent as one parameter because D1 binds at most 100 per statement. */
export const listOf = (sql: SqlClient, values: readonly string[]) =>
	sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`;

/** Decodes the rows a statement returned; every row that leaves a repository goes through it. */
export const rowDecoder = <const Fields extends Schema.Struct.Fields>(
	fields: Fields,
) =>
	Schema.decodeUnknownEffect(
		Schema.mutable(Schema.Array(Schema.Struct(fields))),
	);
