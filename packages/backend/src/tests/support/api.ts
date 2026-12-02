import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { ApiContract } from "@hackerfeed/entity-state/contract";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import { createBackend } from "../../index";
import type { createFakeWorkos } from "./external-services";

const API_ORIGIN = "https://api.hackerfeed.test";

/**
 * The backend as the browser reaches it through apps/api: real auth, routing
 * and oRPC over HTTP. apps/api's origin check is tested in apps/api.
 */
export function createTestApi(
	workos: ReturnType<typeof createFakeWorkos>,
	database: DatabaseContext,
) {
	const handle = createBackend({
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
		/** An API client signed in as this WorkOS user. */
		as(workosUserId: string): ContractRouterClient<ApiContract> {
			const token = workos.accessToken(workosUserId);
			return createORPCClient(
				new RPCLink({
					url: `${API_ORIGIN}/api/rpc`,
					headers: async () => ({ Authorization: `Bearer ${await token}` }),
					fetch: (request) => handle(request),
				}),
			);
		},
	};
}

export type TestApi = ReturnType<typeof createTestApi>;
