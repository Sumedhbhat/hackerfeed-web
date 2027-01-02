import type { ActivityAction } from "@hackerfeed/entity-state/activity";
import type { SqlClient } from "effect/sql/SqlClient";
import type { Fragment } from "effect/sql/Statement";

/**
 * One reader's activity events, as a table to select from. Read activity only
 * through this: it is `activity_events` already filtered to `appUserId`, so a
 * query built on it cannot see another reader's events.
 */
export const readerActivityEvents = (sql: SqlClient, appUserId: string) =>
	sql`(SELECT * FROM activity_events WHERE appUserId = ${appUserId})`;

/**
 * Records `action` as `appUserId`'s own for every story or paper in
 * `subjects`, which completes `SELECT …`: `id FROM stories WHERE …`.
 */
export const recordActivity = (
	sql: SqlClient,
	appUserId: string,
	action: ActivityAction,
	subjects: Fragment,
) =>
	sql`INSERT INTO activity_events (appUserId, action, lastUpdatedBy, ${sql(action.startsWith("story.") ? "storyId" : "paperId")})
		SELECT ${appUserId}, ${action}, ${appUserId}, ${subjects}`;
