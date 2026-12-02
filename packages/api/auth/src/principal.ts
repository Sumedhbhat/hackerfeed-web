import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { createAppUserRepository } from "./app-users";

/** Every reader's role until roles are stored in D1. WorkOS never assigns one. */
export const DEFAULT_ROLE = "base-user";

export type Role = typeof DEFAULT_ROLE;

/** Who is calling, worked out once per request from the verified WorkOS user id. */
export type Principal = {
	appUserId: string;
	workosUserId: string;
	role: Role;
};

export async function resolvePrincipal(
	database: DatabaseContext,
	workosUserId: string,
): Promise<Principal> {
	const appUser =
		await createAppUserRepository(database).getOrCreateByWorkosUserId(
			workosUserId,
		);
	return { appUserId: appUser.id, workosUserId, role: DEFAULT_ROLE };
}
