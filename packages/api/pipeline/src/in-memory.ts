import { resolvePrincipal } from "@hackerfeed/api-auth";
import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { router } from "@hackerfeed/api-features/router";
import { createRouterClient } from "@orpc/server";
import { procedureInterceptors } from "./interceptors";

export type { DatabaseContext } from "@hackerfeed/api-database/client";
export { createInMemoryDatabase } from "@hackerfeed/api-database/in-memory";

export async function createInMemoryApi(
	database: DatabaseContext,
	workosUserId: string,
	{ fetch }: { fetch?: typeof globalThis.fetch } = {},
) {
	const principal = await resolvePrincipal(database, workosUserId);
	return createRouterClient(router, {
		context: { database, principal, fetch },
		interceptors: procedureInterceptors,
	});
}
