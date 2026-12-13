import type { notificationSettings } from "@hackerfeed/entity-state/tables";
import { isoAt } from "../defaults";
import { demoUser } from "./app-users";

export type NotificationSettings = typeof notificationSettings.$inferSelect;

export const demoNotificationSettings: NotificationSettings = {
	appUserId: demoUser.id,
	mode: "off",
	digestTime: "08:00",
	timeZone: "UTC",
	nextDigestAt: null,
	lastDigestDate: null,
	digestCursor: null,
	instantSince: null,
	updatedAt: isoAt("09:00:00"),
};

export const createFrom = (
	fields: Partial<NotificationSettings> = {},
): NotificationSettings => ({ ...demoNotificationSettings, ...fields });

export const rows: NotificationSettings[] = [];
