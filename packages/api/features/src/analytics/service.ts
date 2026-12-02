import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { ReadingDay } from "@hackerfeed/entity-state/analytics";
import { createReadingActivityRepository } from "./repository";

export function createReadingActivityService(database: DatabaseContext) {
	const readingActivity = createReadingActivityRepository(database);

	return {
		listReadingDays(
			appUserId: string,
			timeZone: string,
		): Promise<ReadingDay[]> {
			return readingActivity.listReadingDays(appUserId, timeZone);
		},
	};
}
