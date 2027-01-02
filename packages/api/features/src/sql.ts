import { Schema, SchemaTransformation } from "effect";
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

const dateFromTimestamp = (value: string) =>
	new Date(`${value.replace(" ", "T")}Z`);
export const timestampFromDate = (date: Date) =>
	date.toISOString().slice(0, 19).replace("T", " ");

/** SQLite's `CURRENT_TIMESTAMP`, `2026-07-10 12:00:00` in UTC, as a `Date`. */
export const DateFromTimestamp = Schema.String.pipe(
	Schema.decodeTo(
		Schema.Date,
		SchemaTransformation.transform({
			decode: dateFromTimestamp,
			encode: timestampFromDate,
		}),
	),
);

/** A timestamp from outside the database, checked before a query compares with it. */
export const isTimestamp = Schema.makeFilter((value: string) => {
	const date = dateFromTimestamp(value);
	return !Number.isNaN(date.getTime()) && timestampFromDate(date) === value;
});
