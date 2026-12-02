import type { createFakeWorkos } from "@hackerfeed/api-auth/testing";
import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { ApiContract } from "@hackerfeed/entity-state/contract";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { BatchLinkPlugin } from "@orpc/client/plugins";
import type { ContractRouterClient } from "@orpc/contract";
import { createHttpApi } from "../../http";

const API_ORIGIN = "https://api.hackerfeed.test";

/**
 * The API as the browser reaches it through apps/api: real auth, routing
 * and oRPC over HTTP. apps/api's origin check is tested in apps/api.
 */
export function createTestApi(
	workos: ReturnType<typeof createFakeWorkos>,
	database: DatabaseContext,
) {
	const handle = createHttpApi({
		workos: { apiHostname: workos.apiHostname, clientId: workos.clientId },
		database,
	});

	function request(
		path: string,
		{ token, ...init }: RequestInit & { token?: string } = {},
	) {
		const headers = new Headers(init.headers);
		if (token) headers.set("Authorization", `Bearer ${token}`);
		return handle(new Request(`${API_ORIGIN}${path}`, { ...init, headers }));
	}

	return {
		request,
		/**
		 * An API client signed in as this WorkOS user. With `batch`, calls made
		 * in the same tick share one request, as they do in the web app, and
		 * every request the client sends is pushed to `batch.requests`.
		 */
		as(
			workosUserId: string,
			{ batch }: { batch?: { requests: Request[] } } = {},
		): ContractRouterClient<ApiContract> {
			const token = workos.accessToken(workosUserId);
			return createORPCClient(
				new RPCLink({
					url: `${API_ORIGIN}/api/rpc`,
					headers: async () => ({ Authorization: `Bearer ${await token}` }),
					fetch: (request) => {
						batch?.requests.push(request);
						return handle(request);
					},
					plugins: batch
						? [
								new BatchLinkPlugin({
									url: `${API_ORIGIN}/api/rpc/__batch__`,
									groups: [{ condition: () => true, context: {} }],
								}),
							]
						: [],
				}),
			);
		},
	};
}

export type TestApi = ReturnType<typeof createTestApi>;
