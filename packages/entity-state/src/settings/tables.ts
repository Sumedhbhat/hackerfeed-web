import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";
import { themeModes } from "../appearance/models";
import { chatProviderIds } from "../chat-providers/models";
import { feedWindowSchema, hackerNewsViewSchema } from "../feed/models";
import { notificationModes } from "../notifications/models";
import { appUsers } from "../users/tables";

const listed = (values: readonly string[]) =>
	sql.raw(values.map((value) => `'${value}'`).join(", "));

/** One row per reader, created on their first choice. A null setting means its default, so a changed default reaches everyone who never chose. */
export const userSettings = sqliteTable(
	"user_settings",
	{
		appUserId: text()
			.primaryKey()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		theme: text({ enum: themeModes }),
		paletteId: text(),
		chatProvider: text({ enum: chatProviderIds }),
		paperNotifications: text({ enum: notificationModes }),
		digestTime: text(),
		timeZone: text(),
		feedWindow: text({ enum: feedWindowSchema.options }),
		feedSummaries: integer({ mode: "boolean" }),
		hackerNews: integer({ mode: "boolean" }),
		hackerNewsView: text({ enum: hackerNewsViewSchema.options }),
		updatedAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [
		index("user_settings_paper_notifications_idx").on(table.paperNotifications),
		check(
			"user_settings_theme_check",
			sql`${table.theme} in (${listed(themeModes)})`,
		),
		check(
			"user_settings_chat_provider_check",
			sql`${table.chatProvider} in (${listed(chatProviderIds)})`,
		),
		check(
			"user_settings_paper_notifications_check",
			sql`${table.paperNotifications} in (${listed(notificationModes)})`,
		),
		check(
			"user_settings_digest_time_check",
			sql`(${table.digestTime} glob '[01][0-9]:[0-5][0-9]' or ${table.digestTime} glob '2[0-3]:[0-5][0-9]')`,
		),
	],
);
