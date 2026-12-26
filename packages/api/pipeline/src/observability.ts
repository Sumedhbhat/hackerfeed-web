import {
	InternalError,
	InternalErrors,
} from "@hackerfeed/entity-state/contract";
import { getTraceId, logger } from "@hackerfeed/runtime/logger";
import * as Sentry from "@sentry/core";
import { SentryEffectTracer } from "@sentry/effect/client";
import {
	Cause,
	Effect,
	ErrorReporter,
	Layer,
	Logger,
	type LogLevel,
	Predicate,
	Tracer,
} from "effect";
import { HttpClient } from "effect/http";

const LEVELS: Record<LogLevel.LogLevel, keyof typeof logger> = {
	All: "debug",
	Trace: "debug",
	Debug: "debug",
	Info: "info",
	Warn: "warn",
	Error: "error",
	Fatal: "error",
	None: "debug",
};

/** `Effect.log*("message", { field })` as one `logger` line, with the cause as its `error`. */
const runtimeLogger = Logger.make<unknown, void>(
	({ message, logLevel, cause }) => {
		const [text, fields] = Array.isArray(message) ? message : [message];
		logger[LEVELS[logLevel]](String(text), {
			...(Predicate.isObject(fields) ? fields : {}),
			...(cause.reasons.length > 0 ? { error: Cause.squash(cause) } : {}),
		});
	},
);

const sentryReporter = ErrorReporter.make(({ error }) => {
	Sentry.captureException(error);
});

/**
 * Sentry's tracer without its `context` hook, which sets the active Sentry
 * span around every step of every fiber: a third of a request's CPU time.
 */
const sentryTracer = Tracer.make({
	span: (options) => SentryEffectTracer.span(options),
});

/** Sends Effect's spans, logs and unexpected errors to Sentry, and no trace headers to other services. */
export const observability = Layer.mergeAll(
	Layer.succeed(HttpClient.TracerPropagationEnabled, false),
	Layer.succeed(Tracer.Tracer, sentryTracer),
	Logger.layer([runtimeLogger]),
	ErrorReporter.layer([sentryReporter]),
);

/**
 * Turns a failure the contract doesn't name into `InternalError`: Sentry gets
 * the cause, the browser only the trace ID, and the rest of the batch goes on.
 */
export const internalErrors = Layer.succeed(InternalErrors, (procedure) =>
	Effect.catchCauseIf(procedure, Cause.hasDies, (cause) =>
		Effect.andThen(
			ErrorReporter.report(cause),
			Effect.suspend(() =>
				Effect.fail(new InternalError({ traceId: getTraceId() })),
			),
		),
	),
);
