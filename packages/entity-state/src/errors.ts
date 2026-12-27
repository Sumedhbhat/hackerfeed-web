import { Context, Effect, Schema, SchemaTransformation } from "effect";
import { Rpc } from "effect/rpc";

/** Any failure the contract doesn't name. Its cause stays on the server; `traceId` finds it in Sentry. */
export class InternalError extends Schema.TaggedError<InternalError>()(
	"InternalError",
	{ traceId: Schema.optional(Schema.String) },
) {}

/** The trace ID an `InternalError` carries, provided by the server. */
export const CurrentTraceId = Context.Reference<() => string | undefined>(
	"@hackerfeed/entity-state/CurrentTraceId",
	{ defaultValue: () => () => undefined },
);

/** Encodes any defect as an `InternalError`, never as what it was. */
export const HiddenDefect = InternalError.pipe(
	Schema.decodeTo(
		Schema.Unknown,
		SchemaTransformation.transformEffect<unknown, InternalError>({
			decode: (error) => Effect.succeed(error),
			encode: () =>
				Effect.map(
					CurrentTraceId,
					(traceId) => new InternalError({ traceId: traceId() }),
				),
		}),
	),
);

interface HidingDefects extends Rpc.Custom {
	readonly out: Rpc.Custom.Out<this["success"], this["error"]>;
}

/** `Rpc.make`, except that a defect reaches the browser only as an `InternalError`. */
export const procedure = Rpc.custom<HidingDefects>(({ success, error }) => ({
	success,
	error,
	defect: HiddenDefect,
}));
