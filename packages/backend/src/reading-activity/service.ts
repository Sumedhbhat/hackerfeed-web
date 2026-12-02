import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { ReadingDay } from "@hackerfeed/entity-state/analytics";
import {
	type AuthenticatedWorkosUser,
	resolveCurrentWorkosUser,
} from "../auth/current-user";
import { createUserServiceFromDatabase } from "../users/service";
import { createReadingActivityRepository } from "./repository";

type CurrentUserInput = Parameters<typeof resolveCurrentWorkosUser>[0];

type ReadingActivityRepositoryDependency = {
	listReadingDays(
		appUserId: string,
		timeZone: string,
	): PromiseLike<ReadingDay[]>;
};

type UserServiceDependency = {
	getOrCreateAppUser(
		identity: AuthenticatedWorkosUser,
	): PromiseLike<{ id: string }>;
};

export function createReadingActivityService(
	readingActivity: ReadingActivityRepositoryDependency,
	users: UserServiceDependency,
) {
	return {
		async listReadingDays(
			user: CurrentUserInput,
			timeZone: string,
		): Promise<ReadingDay[]> {
			const appUser = await users.getOrCreateAppUser(
				resolveCurrentWorkosUser(user),
			);
			return readingActivity.listReadingDays(appUser.id, timeZone);
		},
	};
}

export function createReadingActivityServiceFromDatabase(
	database: DatabaseContext,
) {
	return createReadingActivityService(
		createReadingActivityRepository(database),
		createUserServiceFromDatabase(database),
	);
}

export type ReadingActivityService = ReturnType<
	typeof createReadingActivityService
>;
