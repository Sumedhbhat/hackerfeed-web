import type { notifications } from "@hackerfeed/entity-state/tables";
import { DEMO_DATE, isoAt } from "../defaults";
import { demoUser } from "./app-users";
import * as dailyPaperEntries from "./daily-paper-entries";
import * as interestAlerts from "./interest-alerts";

export type Notification = typeof notifications.$inferSelect;

export const demoNotification: Notification = {
	id: "5c1d8e2a-3f4b-4a6c-9d7e-8f0a1b2c3d4e",
	appUserId: demoUser.id,
	kind: "new_papers",
	dedupeKey: `new_papers:${DEMO_DATE}`,
	editionDate: DEMO_DATE,
	paperCount: dailyPaperEntries.rows.length,
	createdAt: isoAt("00:35:00"),
	readAt: null,
	storyAlertId: null,
};

export const createFrom = (
	fields: Partial<Notification> = {},
): Notification => ({ ...demoNotification, ...fields });

const isoFromSqlite = (value: string) => `${value.replace(" ", "T")}.000Z`;

export const storyAlertRows: Notification[] = interestAlerts.rows.map(
	(alert, index) => ({
		id: `5c1d8e2a-3f4b-4a6c-9d7e-${String(index + 1).padStart(12, "0")}`,
		appUserId: alert.appUserId,
		kind: "story_alert",
		dedupeKey: `story_alert:${alert.id}`,
		editionDate: null,
		paperCount: null,
		createdAt: isoFromSqlite(alert.createdAt),
		readAt: index === 0 ? null : isoAt("07:45:00"),
		storyAlertId: alert.id,
	}),
);

export const rows: Notification[] = [demoNotification, ...storyAlertRows];
