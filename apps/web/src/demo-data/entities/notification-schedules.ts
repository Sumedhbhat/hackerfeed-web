import type { notificationSchedules } from "@hackerfeed/entity-state/tables";
import { isoAt } from "../defaults";
import { demoUser } from "./app-users";

export type NotificationSchedule = typeof notificationSchedules.$inferSelect;

export const demoNotificationSchedule: NotificationSchedule = {
	appUserId: demoUser.id,
	nextDigestAt: null,
	lastDigestDate: null,
	digestCursor: null,
	instantSince: null,
	updatedAt: isoAt("09:00:00"),
};

export const createFrom = (
	fields: Partial<NotificationSchedule> = {},
): NotificationSchedule => ({ ...demoNotificationSchedule, ...fields });

export const rows: NotificationSchedule[] = [];
