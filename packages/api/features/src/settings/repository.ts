import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { userSettings } from "@hackerfeed/entity-state/tables";
import { eq, sql } from "drizzle-orm";

export type SettingsRow = typeof userSettings.$inferSelect;
export type SettingsValues = Partial<
	Omit<SettingsRow, "appUserId" | "updatedAt">
>;

export function createSettingsRepository(database: DatabaseContext) {
	return {
		async get(appUserId: string): Promise<SettingsRow | null> {
			const [row] = await database
				.select()
				.from(userSettings)
				.where(eq(userSettings.appUserId, appUserId))
				.limit(1)
				.all();
			return row ?? null;
		},

		save(appUserId: string, values: SettingsValues) {
			return database
				.insert(userSettings)
				.values({ appUserId, ...values })
				.onConflictDoUpdate({
					target: userSettings.appUserId,
					set: { ...values, updatedAt: sql`CURRENT_TIMESTAMP` },
				});
		},
	};
}
