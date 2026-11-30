import type { ApiContract } from "@hackerfeed/entity-state/contract";
import { attachServerTraceId } from "@hackerfeed/error-policy/server-trace";
import { readServerTraceId } from "@hackerfeed/runtime/trace-headers";
import { type ClientLink, createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import type { ApiAuth } from "./auth";

export type ApiClient = ContractRouterClient<ApiContract>;

/** Per call: where the link leaves the trace ID of the response it got. */
type CallContext = { response?: { serverTraceId?: string } };

/** Answers every call: the HTTP link to the API, or the demo's. */
export type ApiLink = ClientLink<CallContext>;

function createHttpLink(
	apiUrl: string,
	auth: Pick<ApiAuth, "getHeaders">,
): ApiLink {
	return new RPCLink<CallContext>({
		url: new URL("/api/rpc", apiUrl).href,
		headers: () => auth.getHeaders(),
		fetch: async (request, init, { context }) => {
			const response = await fetch(request, init);
			if (context.response)
				context.response.serverTraceId = readServerTraceId(response);
			return response;
		},
		interceptors: [
			async ({ next, ...options }) => {
				const response: CallContext["response"] = {};
				try {
					return await next({
						...options,
						context: { ...options.context, response },
					});
				} catch (error) {
					attachServerTraceId(error, response.serverTraceId);
					throw error;
				}
			},
		],
	});
}

/** A client for the API at `apiUrl`, or for `link` when one is given. */
export function createApiClient({
	apiUrl,
	auth,
	link,
}: {
	apiUrl: string;
	auth: Pick<ApiAuth, "getHeaders">;
	link?: ApiLink;
}): ApiClient {
	return createORPCClient(link ?? createHttpLink(apiUrl, auth));
}
