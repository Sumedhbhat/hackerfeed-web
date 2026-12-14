import type { userPreferences } from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { demoUser } from "./app-users";

export type UserPreferences = typeof userPreferences.$inferSelect;

export const demoPreferences: UserPreferences = {
	appUserId: demoUser.id,
	mode: "auto",
	paletteId: null,
	chatProvider: "chatgpt",
	updatedAt: sqliteAt("09:00:00"),
};

export const createFrom = (
	fields: Partial<UserPreferences> = {},
): UserPreferences => ({ ...demoPreferences, ...fields });

/** Empty on purpose: the demo reader has not chosen yet, so previews open on the defaults. */
export const rows: UserPreferences[] = [];
