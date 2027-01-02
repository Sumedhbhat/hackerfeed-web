import type { userSettings } from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { demoUser } from "./app-users";

export type UserSettings = typeof userSettings.$inferSelect;

export const demoSettings: UserSettings = {
	appUserId: demoUser.id,
	theme: null,
	paletteId: null,
	chatProvider: null,
	paperNotifications: null,
	digestTime: null,
	timeZone: null,
	feedWindow: null,
	feedSummaries: null,
	hackerNews: null,
	hackerNewsView: null,
	updatedAt: sqliteAt("09:00:00"),
};

export const createFrom = (
	fields: Partial<UserSettings> = {},
): UserSettings => ({ ...demoSettings, ...fields });

/** Empty on purpose: the demo reader has not chosen yet, so previews open on the defaults. */
export const rows: UserSettings[] = [];
