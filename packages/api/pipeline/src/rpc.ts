import type { CurrentReader } from "@hackerfeed/api-auth";
import { router } from "@hackerfeed/api-features/router";
import { CurrentTraceId, contract } from "@hackerfeed/entity-state/contract";
import { getTraceId } from "@hackerfeed/runtime/logger";
import { Effect, Layer } from "effect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import type { SqlClient } from "effect/sql/SqlClient";

/**
 * Answers one HTTP request's calls as `reader`. The server and every service
 * behind it live only as long as the request: Workers can't share I/O between
 * requests, and no state can outlast the reader it was built for.
 */
export const answerCalls = <E>(
	reader: Layer.Layer<CurrentReader, E, SqlClient>,
) =>
	RpcServer.toHttpEffect(contract, {
		disableFatalDefects: true,
		onInvalidRequest: ({ reason, request }) =>
			Effect.logWarning("Rejected an API call", {
				reason,
				procedure: request.tag,
			}),
	}).pipe(
		Effect.flatten,
		Effect.provide([
			router,
			Layer.succeed(CurrentTraceId, getTraceId),
			RpcSerialization.layerJson,
		]),
		Effect.provide(reader),
	);
