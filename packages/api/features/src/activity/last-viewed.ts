import { storyViewedActions } from "@hackerfeed/entity-state/activity";
import type { SqlClient } from "effect/sql/SqlClient";
import type { Fragment } from "effect/sql/Statement";
import { readerActivityEvents } from "./events";

/**
 * One row per story the reader has opened: `storyId` and the latest
 * `lastViewedAt`. `where` narrows the events before they are grouped.
 */
export const lastStoryViews = (
	sql: SqlClient,
	appUserId: string,
	where: Fragment = sql`1 = 1`,
) =>
	sql`(SELECT storyId, max(occurredAt) AS lastViewedAt
		FROM ${readerActivityEvents(sql, appUserId)}
		WHERE ${sql.in("action", storyViewedActions)} AND ${where}
		GROUP BY storyId)`;
