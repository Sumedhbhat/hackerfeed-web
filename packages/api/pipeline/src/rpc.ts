import { CurrentReader, resolvePrincipal } from "@hackerfeed/api-auth";
import { router, services } from "@hackerfeed/api-features/router";
import {
	CurrentTraceId,
	contract,
	HiddenDefect,
	MAX_CALLS_PER_REQUEST,
	type Procedures,
} from "@hackerfeed/entity-state/contract";
import { getTraceId } from "@hackerfeed/runtime/logger";
import {
	Effect,
	ErrorReporter,
	Exit,
	Layer,
	Option,
	Schema,
	Stream,
} from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { Rpc, RpcSerialization } from "effect/rpc";

/** The envelopes our client sends; Effect gives extra fields meanings we don't use. */
const Calls = Schema.Array(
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
		(calls) => new Set(calls.map(({ id }) => String(id))).size === calls.length,
	),
);
type Call = (typeof Calls.Type)[number];

const decodeCalls = Schema.decodeUnknownOption(Calls, {
	onExcessProperty: "error",
});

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

const { contentType } = RpcSerialization.ndjson;
const toLine = (message: object) => `${JSON.stringify(message)}\n`;

const encodeDefect = Schema.encodeEffect(
	Schema.toCodecJson(Schema.Exit(Schema.Never, Schema.Never, HiddenDefect)),
);

const compile = (procedure: Procedures) => ({
	decodeInput: Schema.decodeUnknownEffect(
		Schema.toCodecJson(procedure.payloadSchema),
	),
	encodeExit: Schema.encodeUnknownEffect(
		Schema.toCodecJson(Rpc.exitSchema(procedure)),
	),
});
const compiled = new Map<string, ReturnType<typeof compile>>();

/** A procedure's codecs, compiled on its first call to keep the Worker's start short. */
function codecsOf(procedure: Procedures) {
	let codecs = compiled.get(procedure._tag);
	if (!codecs) {
		codecs = compile(procedure);
		compiled.set(procedure._tag, codecs);
	}
	return codecs;
}

const refuse = (tag: string, reason: string) =>
	Effect.andThen(
		Effect.logWarning("Rejected an API call", { reason, procedure: tag }),
		encodeDefect(Exit.die(reason)),
	);

/** Runs a call and encodes its result, or its failure as the contract names it. */
const run = Effect.fnUntraced(function* ({ tag, payload }: Call) {
	const procedure = contract.requests.get(tag);
	if (!procedure) return yield* refuse(tag, "UnknownTag");
	const { decodeInput, encodeExit } = codecsOf(procedure);
	const input = yield* Effect.option(decodeInput(payload));
	if (Option.isNone(input)) return yield* refuse(tag, "InvalidPayload");

	const [domain] = tag.split(".") as [keyof typeof router];
	const controller: Effect.Effect<
		Record<string, (input: never) => Effect.Effect<unknown, unknown>>,
		never,
		Effect.Services<(typeof router)[typeof domain]>
	> = router[domain];
	return yield* controller.pipe(
		Effect.flatMap((handlers) => handlers[tag](input.value as never)),
		Effect.withSpan(tag, { kind: "server" }, { captureStackTrace: false }),
		Effect.exit,
		Effect.tap((exit) =>
			Exit.isFailure(exit) ? ErrorReporter.report(exit.cause) : Effect.void,
		),
		Effect.flatMap(encodeExit),
		// The result isn't what the contract promises.
		Effect.catchCause((cause) =>
			Effect.andThen(
				ErrorReporter.report(cause),
				encodeDefect(Exit.die(cause)),
			),
		),
	);
});

const answer = (call: Call) =>
	Effect.map(Effect.orDie(run(call)), (exit) =>
		toLine({ _tag: "Exit", requestId: call.id, exit }),
	);

/** What `answerCalls` needs besides a database. */
export const rpcServices = Layer.merge(
	services,
	Layer.succeed(CurrentTraceId, getTraceId),
);

/**
 * Answers one HTTP request's calls as `workosUserId`, one line per call, in the
 * wire format of `effect/rpc`'s client. Its server isn't used: requests on
 * Workers can't share one, and one per request took a quarter of the CPU time
 * (`bun run bench:api`).
 *
 * A body that isn't a few whole calls is refused before any of them runs.
 */
export const answerCalls = Effect.fnUntraced(function* (workosUserId: string) {
	const request = yield* HttpServerRequest.HttpServerRequest;
	const calls = decodeCalls(parseLines(yield* Effect.orDie(request.text)));
	if (Option.isNone(calls)) {
		yield* Effect.logWarning("Refused an API request that isn't a few calls");
		const defect = `Expected 1 to ${MAX_CALLS_PER_REQUEST} API calls`;
		return HttpServerResponse.text(toLine({ _tag: "Defect", defect }), {
			contentType,
		});
	}

	const reader = yield* resolvePrincipal(workosUserId);
	const [first, ...others] = calls.value;
	if (others.length === 0)
		return HttpServerResponse.text(
			yield* answer(first).pipe(
				Effect.provideService(CurrentReader, reader),
				Effect.interruptible,
			),
			{ contentType },
		);

	const context = yield* Effect.context<Layer.Success<typeof rpcServices>>();
	return HttpServerResponse.stream(
		Stream.fromIterable(calls.value).pipe(
			Stream.mapEffect(answer, { concurrency: "unbounded", unordered: true }),
			Stream.encodeText,
			Stream.provideService(CurrentReader, reader),
			Stream.provideContext(context),
		),
		{ contentType },
	);
});
