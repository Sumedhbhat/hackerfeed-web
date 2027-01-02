import type { Call } from "@hackerfeed/entity-state/client";
import { InternalError } from "@hackerfeed/entity-state/contract";
import { createRpcCall } from "@hackerfeed/entity-state/rpc-call";
import { ApiError } from "@hackerfeed/error-policy";
import { attachServerTraceId } from "@hackerfeed/error-policy/server-trace";
import { SERVER_TRACE_ID_HEADER } from "@hackerfeed/runtime/trace-headers";
import { Predicate } from "effect";
import { HttpClientError } from "effect/http";
import { RpcClientError } from "effect/rpc";

function withTraceId(error: ApiError, traceId: string | undefined) {
	attachServerTraceId(error, traceId);
	return error;
}

/** The API client's failure as the rest of the app knows it, with the Worker's trace ID if it answered. */
function toApiError(error: unknown): unknown {
	if (error instanceof InternalError)
		return withTraceId(
			new ApiError({ kind: "http", status: 500 }, error),
			error.traceId,
		);
	if (!(error instanceof RpcClientError.RpcClientError))
		return Predicate.hasProperty(error, "_tag")
			? new ApiError({ kind: "api", tag: String(error._tag) }, error)
			: error;

	const { reason } = error;
	if (!(reason instanceof HttpClientError.HttpClientErrorSchema)) return error;
	const { cause } = reason;
	if (cause instanceof HttpClientError.StatusCodeError)
		return withTraceId(
			new ApiError({ kind: "http", status: cause.response.status }, cause),
			cause.response.headers[SERVER_TRACE_ID_HEADER],
		);
	// Reading a streamed answer fails with DecodeError when the connection drops.
	return reason.kind === "TransportError" || reason.kind === "DecodeError"
		? new ApiError({ kind: "network" }, cause)
		: error;
}

/**
 * Calls the API over HTTP. Credentials are set once per request, not per
 * call: the API authenticates only the request.
 */
export function createHttpCall(
	apiUrl: string,
	getHeaders: () => Promise<Record<string, string>>,
): Call {
	const call = createRpcCall({
		url: new URL("/api/rpc", apiUrl).href,
		fetch: async (request) => {
			for (const [name, value] of Object.entries(await getHeaders()))
				request.headers.set(name, value);
			return fetch(request);
		},
	});
	return async (tag, input, options) => {
		try {
			return await call(tag, input, options);
		} catch (error) {
			throw toApiError(error);
		}
	};
}
