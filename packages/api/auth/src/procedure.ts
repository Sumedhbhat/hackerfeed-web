import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { contract } from "@hackerfeed/entity-state/contract";
import { implement } from "@orpc/server";
import type { Principal } from "./principal";

export type ApiContext = {
	database: DatabaseContext;
	principal: Principal;
	/** Requests to sites the reader names, such as RSS feeds; the demo answers them itself. */
	fetch?: typeof fetch;
};

export const authed = implement(contract).$context<ApiContext>();
