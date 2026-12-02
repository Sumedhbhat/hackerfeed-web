import { resolvePrincipal } from "@hackerfeed/api-auth";
import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { router } from "@hackerfeed/api-features/router";
import { createRouterClient } from "@orpc/server";
import { procedureInterceptors } from "./interceptors";

export {
	createRemoteDatabaseContext,
	type DatabaseContext,
} from "@hackerfeed/api-database/client";
export { migrations } from "@hackerfeed/api-database/migrations";

/**
 * The same API without HTTP, signed in as `workosUserId`: the demo build runs
 * it in the browser over an in-memory SQLite.
 */
export async function createInMemoryApi(
	database: DatabaseContext,
	workosUserId: string,
) {
	const principal = await resolvePrincipal(database, workosUserId);
	return createRouterClient(router, {
		context: { database, principal },
		interceptors: procedureInterceptors,
	});
}
