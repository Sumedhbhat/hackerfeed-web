import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { NotificationMode } from "@hackerfeed/entity-state/notifications";
import { notificationSchedules } from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";
import { createSettingsService } from "../settings/service";
import { runNotificationDelivery } from "./delivery";
import { createNotificationService } from "./service";

export const EDITION = "2026-06-20";
export const NEXT_EDITION = "2026-06-21";

export type NotificationChoice = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string;
};

export const INDIA_DIGEST: NotificationChoice = {
	mode: "digest",
	digestTime: "08:00",
	timeZone: "Asia/Kolkata",
};

export function settingsAt(database: DatabaseContext, iso: string) {
	const now = () => new Date(iso);
	const settings = createSettingsService(database, { now });
	const notificationService = createNotificationService(database, { now });
	return {
		subscribePush: notificationService.subscribePush,
		async updateSettings(
			appUserId: string,
			{ mode, digestTime, timeZone }: NotificationChoice,
		) {
			const saved = await settings.update(appUserId, [
				{ name: "paperNotifications", value: mode },
				{ name: "digestTime", value: digestTime },
				{ name: "timeZone", value: timeZone },
			]);
			return { ...saved, ...(await notificationService.schedule(appUserId)) };
		},
	};
}

export function deliverAt(
	database: DatabaseContext,
	iso: string,
	options: Parameters<typeof runNotificationDelivery>[1] = {},
) {
	return runNotificationDelivery(database, { now: new Date(iso), ...options });
}

export async function inboxOf(database: DatabaseContext, appUserId: string) {
	return (await createNotificationService(database).list(appUserId)).items;
}

export async function scheduleOf(database: DatabaseContext, appUserId: string) {
	const [row] = await database
		.select()
		.from(notificationSchedules)
		.where(eq(notificationSchedules.appUserId, appUserId));
	return row;
}
