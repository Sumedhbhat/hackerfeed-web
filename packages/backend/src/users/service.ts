import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { AuthenticatedWorkosUser } from "../auth/current-user";
import { createUserRepository, type UserRepository } from "./repository";

export function createUserService(users: UserRepository) {
	return {
		getOrCreateAppUser(identity: AuthenticatedWorkosUser) {
			return users.getOrCreateByWorkosUserId(identity.workosUserId);
		},
	};
}

export function createUserServiceFromDatabase(database: DatabaseContext) {
	return createUserService(createUserRepository(database));
}

export type UserService = ReturnType<typeof createUserService>;
