import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";
import { stories } from "../hacker-news/tables";
import { hfPapers } from "../papers/tables";
import { appUsers } from "../users/tables";

export const activityActions = [
	"story.read",
	"story.discussion_opened",
	"story.chat_opened",
	"story.favorited",
	"story.unfavorited",
	"paper.read",
	"paper.chat_opened",
	"paper.favorited",
	"paper.unfavorited",
] as const;

export type ActivityAction = (typeof activityActions)[number];

export const storyViewedActions = [
	"story.read",
	"story.discussion_opened",
] as const satisfies ActivityAction[];

export const activityEvents = sqliteTable(
	"activity_events",
	{
		id: integer().primaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "restrict" }),
		action: text({ enum: activityActions }).notNull(),
		storyId: text().references(() => stories.id, { onDelete: "restrict" }),
		paperId: text().references(() => hfPapers.id, { onDelete: "restrict" }),
		occurredAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
		lastUpdatedDate: text().notNull().default(sql`CURRENT_TIMESTAMP`),
		lastUpdatedBy: text().notNull(),
	},
	(table) => [
		index("activity_events_app_user_id_occurred_at_idx").on(
			table.appUserId,
			table.occurredAt,
		),
		index("activity_events_action_occurred_at_idx").on(
			table.action,
			table.occurredAt,
		),
		index("activity_events_story_id_idx").on(table.storyId),
		index("activity_events_app_user_id_story_id_occurred_at_idx").on(
			table.appUserId,
			table.storyId,
			table.occurredAt,
		),
		index("activity_events_paper_id_idx").on(table.paperId),
		check(
			"activity_events_subject_check",
			sql`(${table.storyId} is not null and ${table.paperId} is null and substr(${table.action}, 1, 6) = 'story.') or (${table.paperId} is not null and ${table.storyId} is null and substr(${table.action}, 1, 6) = 'paper.')`,
		),
	],
);
