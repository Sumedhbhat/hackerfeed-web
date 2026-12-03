import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { contract } from "@hackerfeed/entity-state/contract";
import { implement } from "@orpc/server";
import type { Principal } from "./principal";

export type ApiContext = {
	database: DatabaseContext;
	principal: Principal;
};

export const authed = implement(contract).$context<ApiContext>();
