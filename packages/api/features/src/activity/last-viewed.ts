import { storyViewedActions } from "@hackerfeed/entity-state/activity";
import { Schema, SchemaTransformation } from "effect";
import type { SqlClient } from "effect/sql/SqlClient";
import { readerActivityEvents } from "./events";

/** One row per story the reader has opened: `storyId` and the latest `lastViewedAt`. */
export const lastStoryViews = (sql: SqlClient, appUserId: string) =>
	sql`(SELECT storyId, max(occurredAt) AS lastViewedAt
		FROM ${readerActivityEvents(sql, appUserId)}
		WHERE ${sql.in("action", storyViewedActions)}
		GROUP BY storyId)`;

/** SQLite's `CURRENT_TIMESTAMP`, `2026-07-10 12:00:00` in UTC, as a `Date`. */
export const DateFromTimestamp = Schema.String.pipe(
	Schema.decodeTo(
		Schema.Date,
		SchemaTransformation.transform({
			decode: (value) => new Date(`${value.replace(" ", "T")}Z`),
			encode: (date) => date.toISOString().slice(0, 19).replace("T", " "),
		}),
	),
);
