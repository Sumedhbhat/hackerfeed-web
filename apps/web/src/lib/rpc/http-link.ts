import type { ApiContract } from "@hackerfeed/entity-state/contract";
import { attachServerTraceId } from "@hackerfeed/error-policy/server-trace";
import {
	readServerTraceId,
	SERVER_TRACE_ID_HEADER,
} from "@hackerfeed/runtime/trace-headers";
import {
	type ClientLink,
	COMMON_ORPC_ERROR_DEFS,
	type CommonORPCErrorCode,
	ORPCError,
} from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { BatchLinkPlugin } from "@orpc/client/plugins";
import type { ContractRouterClient } from "@orpc/contract";

export type ApiClient = ContractRouterClient<ApiContract>;

/** Per call: where the link leaves the trace ID of the response it got. */
type CallContext = { response?: { serverTraceId?: string } };

/** Answers every call: the HTTP link to the API, or the demo's. */
export type ApiLink = ClientLink<CallContext>;

const BATCH_HEADER = "x-orpc-batch";

function codeFor(status: number): CommonORPCErrorCode {
	const match = Object.entries(COMMON_ORPC_ERROR_DEFS).find(
		([, definition]) => definition.status === status,
	);
	return (
		(match?.[0] as CommonORPCErrorCode | undefined) ?? "INTERNAL_SERVER_ERROR"
	);
}

/**
 * A batch the API turned away as a whole (its 401 before routing, or a 500
 * outside oRPC) isn't in batch format, so every call in it gets this error.
 */
function batchRejection(response: Response) {
	const error = new ORPCError(codeFor(response.status), {
		status: response.status,
	});
	attachServerTraceId(error, readServerTraceId(response));
	return error;
}

/**
 * Credentials are set once per HTTP request, not per call, so a batch never
 * carries two tokens: the API authenticates only the outer request.
 */
export function createHttpLink(
	apiUrl: string,
	getHeaders: () => Promise<Record<string, string>>,
): ApiLink {
	const url = new URL("/api/rpc", apiUrl).href;
	return new RPCLink<CallContext>({
		url,
		fetch: async (request, init) => {
			const headers = new Headers(request.headers);
			for (const [name, value] of Object.entries(await getHeaders()))
				headers.set(name, value);
			const response = await fetch(new Request(request, { headers }), init);
			if (request.headers.has(BATCH_HEADER) && !response.ok)
				throw batchRejection(response);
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
		clientInterceptors: [
			async ({ next, context }) => {
				const response = await next();
				const traceId = response.headers[SERVER_TRACE_ID_HEADER];
				if (context.response && typeof traceId === "string")
					context.response.serverTraceId = traceId;
				return response;
			},
		],
		plugins: [
			new BatchLinkPlugin({
				url: `${url}/__batch__`,
				groups: [{ condition: () => true, context: {} }],
			}),
		],
	});
}
