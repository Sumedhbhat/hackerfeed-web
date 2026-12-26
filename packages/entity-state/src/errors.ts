import { ErrorReporter, Schema } from "effect";
import { RpcMiddleware } from "effect/rpc";

/** Any failure the contract doesn't name. Its cause stays on the server; `traceId` finds it in Sentry. */
export class InternalError extends Schema.TaggedError<InternalError>()(
	"InternalError",
	{ traceId: Schema.optional(Schema.String) },
) {
	readonly [ErrorReporter.ignore] = true;
}

export class InternalErrors extends RpcMiddleware.Service<InternalErrors>()(
	"@hackerfeed/entity-state/InternalErrors",
	{ error: InternalError },
) {}
