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
import { notificationKinds, notificationModes } from "./models";

/**
 * One row per reader, created on their first save; no row means notifications
 * are off. Times are UTC ISO strings; `digestTime` is the reader's wall-clock
 * time in `timeZone`, so 08:00 stays 08:00 across daylight saving.
 */
export const notificationSettings = sqliteTable(
	"notification_settings",
	{
		appUserId: text()
			.primaryKey()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		mode: text({ enum: notificationModes }).notNull(),
		digestTime: text().notNull(),
		timeZone: text().notNull(),
		nextDigestAt: text(),
		/** The local date of the last digest sent, so a day never gets two. */
		lastDigestDate: text(),
		/** Papers first stored after this go in the next digest. */
		digestCursor: text(),
		/** Only papers ingested after the reader turned on instant notifications count. */
		instantSince: text(),
		updatedAt: text().notNull(),
	},
	(table) => [
		index("notification_settings_mode_next_digest_at_idx").on(
			table.mode,
			table.nextDigestAt,
		),
		check(
			"notification_settings_mode_check",
			sql`${table.mode} in ('off', 'instant', 'digest')`,
		),
		check(
			"notification_settings_digest_time_check",
			sql`(${table.digestTime} glob '[01][0-9]:[0-5][0-9]' or ${table.digestTime} glob '2[0-3]:[0-5][0-9]')`,
		),
	],
);

/**
 * A reader's in-app inbox. `dedupeKey` (one edition, or one local day's digest)
 * is unique per reader, so a retried job never sends the same thing twice.
 */
export const notifications = sqliteTable(
	"notifications",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		kind: text({ enum: notificationKinds }).notNull(),
		dedupeKey: text().notNull(),
		editionDate: text().notNull(),
		paperCount: integer().notNull(),
		createdAt: text().notNull(),
		readAt: text(),
	},
	(table) => [
		unique().on(table.appUserId, table.dedupeKey),
		index("notifications_app_user_id_created_at_idx").on(
			table.appUserId,
			table.createdAt,
		),
		index("notifications_created_at_idx").on(table.createdAt),
		check(
			"notifications_kind_check",
			sql`${table.kind} in ('new_papers', 'daily_digest')`,
		),
	],
);

/**
 * A browser that asked for push notifications. Only the endpoint is kept:
 * pushes carry no payload, so the encryption keys are never needed.
 */
export const pushSubscriptions = sqliteTable(
	"push_subscriptions",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		endpoint: text().notNull().unique(),
		createdAt: text().notNull(),
	},
	(table) => [
		index("push_subscriptions_app_user_id_created_at_idx").on(
			table.appUserId,
			table.createdAt,
		),
	],
);
