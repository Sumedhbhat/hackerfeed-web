import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { contract } from "@hackerfeed/entity-state/contract";
import { implement } from "@orpc/server";
import type { Principal } from "./principal";

export type ApiContext = {
	database: DatabaseContext;
	principal: Principal;
};

/** Where every controller starts: the contract, with a signed-in principal in its context. */
export const authed = implement(contract).$context<ApiContext>();
