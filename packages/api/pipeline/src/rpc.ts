import type { CurrentReader } from "@hackerfeed/api-auth";
import { router } from "@hackerfeed/api-features/router";
import { CurrentTraceId, contract } from "@hackerfeed/entity-state/contract";
import { MAX_CALLS_PER_REQUEST } from "@hackerfeed/entity-state/rpc-call";
import { getTraceId } from "@hackerfeed/runtime/logger";
import { Effect, Layer, Predicate } from "effect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import type { SqlClient } from "effect/sql/SqlClient";

/**
 * NDJSON, so each answer is sent when it is ready. A body that isn't a few
 * calls is refused whole: Effect would run any number of them, and quote its
 * own code about malformed ones.
 */
const fewCalls = Layer.succeed(RpcSerialization.RpcSerialization, {
	...RpcSerialization.ndjson,
	makeUnsafe: (options) => {
		const parser = RpcSerialization.ndjson.makeUnsafe(options);
		const parse = (body: string | Uint8Array) => {
			try {
				return parser.decode(body);
			} catch {
				return [];
			}
		};
		return {
			encode: parser.encode,
			decode: (body) => {
				const calls = parse(body);
				if (
					calls.length === 0 ||
					calls.length > MAX_CALLS_PER_REQUEST ||
					!calls.every(Predicate.isTagged("Request"))
				)
					throw `Expected 1 to ${MAX_CALLS_PER_REQUEST} API calls`;
				return calls;
			},
		};
	},
});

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
			fewCalls,
		]),
		Effect.provide(reader),
	);
