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
import { notificationKinds } from "./models";

export const notificationSchedules = sqliteTable(
	"notification_schedules",
	{
		appUserId: text()
			.primaryKey()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		nextDigestAt: text(),
		lastDigestDate: text(),
		digestCursor: text(),
		instantSince: text(),
		updatedAt: text().notNull(),
	},
	(table) => [
		index("notification_schedules_next_digest_at_idx").on(table.nextDigestAt),
	],
);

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
