import type { AuthenticatedWorkosUser } from "../auth/current-user";
import type { DatabaseContext } from "../database/client";

export type RpcContext = {
	database: DatabaseContext;
	user: AuthenticatedWorkosUser | null;
};
