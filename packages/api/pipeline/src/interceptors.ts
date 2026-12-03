import type { ApiContext } from "@hackerfeed/api-auth";
import {
	InvalidInputError,
	NotFoundError,
} from "@hackerfeed/api-features/errors";
import { getTraceId } from "@hackerfeed/runtime/logger";
import { SERVER_TRACE_ID_HEADER } from "@hackerfeed/runtime/trace-headers";
import { ORPCError } from "@orpc/server";
import type { RPCHandlerOptions } from "@orpc/server/fetch";
import * as Sentry from "@sentry/core";

type ProcedureInterceptor = NonNullable<
	RPCHandlerOptions<ApiContext>["clientInterceptors"]
>[number];
type RootInterceptor = NonNullable<
	RPCHandlerOptions<ApiContext>["rootInterceptors"]
>[number];

const traceProcedure: ProcedureInterceptor = ({ path, next }) =>
	Sentry.startSpan({ name: path.join("."), op: "rpc.server" }, async () => {
		try {
			return await next();
		} catch (error) {
			if (!(error instanceof ORPCError) || error.status >= 500)
				Sentry.captureException(error);
			throw error;
		}
	});

const mapDomainErrors: ProcedureInterceptor = async ({ next }) => {
	try {
		return await next();
	} catch (error) {
		if (error instanceof NotFoundError)
			throw new ORPCError("NOT_FOUND", {
				message: error.message,
				cause: error,
			});
		if (error instanceof InvalidInputError)
			throw new ORPCError("BAD_REQUEST", {
				message: error.message,
				cause: error,
			});
		throw error;
	}
};

export const procedureInterceptors = [traceProcedure, mapDomainErrors];

/**
 * A root interceptor, so it also wraps the error responses oRPC encodes, and
 * BatchHandlerPlugin runs it once per call in a batch.
 */
export const stampServerTraceId: RootInterceptor = async ({ next }) => {
	const result = await next();
	const traceId = getTraceId();
	if (!result.matched || !traceId) return result;
	return {
		...result,
		response: {
			...result.response,
			headers: {
				...result.response.headers,
				[SERVER_TRACE_ID_HEADER]: traceId,
			},
		},
	};
};
