import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	sqliteTable,
	text,
	unique,
} from "drizzle-orm/sqlite-core";
import { uuidPrimaryKey } from "../columns";
import { appUsers } from "../users/tables";
import {
	alertFeedbackValues,
	alertSensitivities,
	topicKinds,
	topicStatuses,
} from "./models";

export const interestCandidateStories = sqliteTable(
	"interest_candidate_stories",
	{
		hnStoryId: integer().primaryKey(),
		title: text().notNull(),
		url: text(),
		points: integer().notNull(),
		commentCount: integer().notNull(),
		postedAt: text().notNull(),
		lastSeenAt: text().notNull(),
	},
	(table) => [
		index("interest_candidate_stories_posted_at_idx").on(table.postedAt),
	],
);

export const interestAlertSettings = sqliteTable(
	"interest_alert_settings",
	{
		appUserId: text()
			.primaryKey()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		enabled: integer({ mode: "boolean" }).notNull().default(false),
		sensitivity: text({ enum: alertSensitivities })
			.notNull()
			.default("focused"),
		dailyLimit: integer().notNull().default(3),
		lastCheckedAt: text(),
		updatedAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [
		index("interest_alert_settings_enabled_idx").on(table.enabled),
		check(
			"interest_alert_settings_sensitivity_check",
			sql`${table.sensitivity} in ('focused', 'balanced', 'broad')`,
		),
		check(
			"interest_alert_settings_daily_limit_check",
			sql`${table.dailyLimit} between 1 and 10`,
		),
	],
);

export const interestTopics = sqliteTable(
	"interest_topics",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		label: text().notNull(),
		kind: text({ enum: topicKinds }).notNull(),
		normalized: text().notNull(),
		status: text({ enum: topicStatuses }).notNull(),
		createdAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [
		unique().on(table.appUserId, table.kind, table.normalized),
		check("interest_topics_kind_check", sql`${table.kind} in ('term', 'site')`),
		check(
			"interest_topics_status_check",
			sql`${table.status} in ('followed', 'muted')`,
		),
	],
);

export const interestAlerts = sqliteTable(
	"interest_alerts",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		hnStoryId: integer().notNull(),
		title: text().notNull(),
		url: text(),
		points: integer().notNull(),
		commentCount: integer().notNull(),
		postedAt: text().notNull(),
		topic: text().notNull(),
		rule: text().notNull(),
		createdAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
		openedAt: text(),
		feedback: text({ enum: alertFeedbackValues }),
		feedbackAt: text(),
	},
	(table) => [
		unique().on(table.appUserId, table.hnStoryId),
		index("interest_alerts_app_user_id_created_at_idx").on(
			table.appUserId,
			table.createdAt,
		),
		index("interest_alerts_created_at_idx").on(table.createdAt),
		check(
			"interest_alerts_feedback_check",
			sql`${table.feedback} is null or ${table.feedback} in ('useful', 'not_interested')`,
		),
	],
);
