import {
	createRequestAuthenticator,
	resolvePrincipal,
	type WorkosConfig,
} from "@hackerfeed/api-auth";
import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { router } from "@hackerfeed/api-features/router";
import { call } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { BatchHandlerPlugin } from "@orpc/server/plugins";
import { procedureInterceptors, stampServerTraceId } from "./interceptors";

export type HttpApiConfig = {
	workos: WorkosConfig;
	database: DatabaseContext;
};

const handler = new RPCHandler(router, {
	plugins: [new BatchHandlerPlugin()],
	rootInterceptors: [stampServerTraceId],
	clientInterceptors: procedureInterceptors,
});

const unauthorized = () =>
	Response.json(
		{ error: "Unauthorized", message: "Sign in to use HackerFeed." },
		{
			status: 401,
			headers: { "WWW-Authenticate": 'Bearer realm="HackerFeed"' },
		},
	);

const notFound = () => Response.json({ error: "Not Found" }, { status: 404 });

/**
 * The API's request handler. Every request needs a valid WorkOS access token;
 * without one it gets 401 before any route runs. The reader is looked up once
 * per request and shared by every call in a batch.
 */
export function createHttpApi({ workos, database }: HttpApiConfig) {
	const authenticate = createRequestAuthenticator(workos);

	return async function handleRequest(request: Request): Promise<Response> {
		const workosUserId = await authenticate(request);
		if (!workosUserId) return unauthorized();

		const { pathname } = new URL(request.url);
		if (pathname.startsWith("/api/rpc/")) {
			const principal = await resolvePrincipal(database, workosUserId);
			const { matched, response } = await handler.handle(request, {
				prefix: "/api/rpc",
				context: { database, principal },
			});
			return matched ? response : notFound();
		}
		// Kept for tabs opened before featureFlags.get; remove after the next release.
		if (pathname === "/api/feature-flags" && request.method === "GET") {
			const principal = await resolvePrincipal(database, workosUserId);
			const flags = await call(router.featureFlags.get, undefined, {
				context: { database, principal },
			});
			return Response.json(
				{ flags },
				{ headers: { "Cache-Control": "no-store" } },
			);
		}
		return notFound();
	};
}
