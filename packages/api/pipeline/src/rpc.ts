import type { CurrentReader } from "@hackerfeed/api-auth";
import { router } from "@hackerfeed/api-features/router";
import {
	CurrentTraceId,
	contract,
	MAX_CALLS_PER_REQUEST,
} from "@hackerfeed/entity-state/contract";
import { getTraceId, logger } from "@hackerfeed/runtime/logger";
import { Effect, Layer, Option, Schema } from "effect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import type { SqlClient } from "effect/sql/SqlClient";

/** The envelopes our client sends; Effect gives extra fields meanings we don't use. */
const decodeCalls = Schema.decodeUnknownOption(
	Schema.Array(
		Schema.Struct({
			_tag: Schema.Literal("Request"),
			id: Schema.Union([Schema.String, Schema.Int]),
			tag: Schema.String,
			payload: Schema.Unknown,
			headers: Schema.Array(Schema.Tuple([Schema.String, Schema.String])),
		}),
	).check(
		Schema.isBetweenLength(1, MAX_CALLS_PER_REQUEST),
		Schema.makeFilter(
			(calls) =>
				new Set(calls.map(({ id }) => String(id))).size === calls.length,
		),
	),
	{ onExcessProperty: "error" },
);

function parseLines(body: string): unknown {
	try {
		return body
			.trimEnd()
			.split("\n")
			.map((line) => JSON.parse(line));
	} catch {
		return undefined;
	}
}

/**
 * NDJSON, so each answer is sent when it is ready. A body that isn't a few
 * whole calls is refused before any of them runs: Effect would run the valid
 * ones, in any number, and quote its own code about the rest.
 */
const fewCalls = Layer.succeed(RpcSerialization.RpcSerialization, {
	...RpcSerialization.ndjson,
	makeUnsafe: (options) => ({
		encode: RpcSerialization.ndjson.makeUnsafe(options).encode,
		decode: (body) => {
			const calls = decodeCalls(
				parseLines(
					typeof body === "string" ? body : new TextDecoder().decode(body),
				),
			);
			if (Option.isSome(calls)) return calls.value;
			logger.warn("Refused an API request that isn't a few calls");
			throw `Expected 1 to ${MAX_CALLS_PER_REQUEST} API calls`;
		},
	}),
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
