import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { AuthenticatedWorkosUser } from "../auth/current-user";

export type RpcContext = {
	database: DatabaseContext;
	user: AuthenticatedWorkosUser | null;
};
