import { layerD1 } from "@hackerfeed/api-database/client";
import { PaperIngestion } from "@hackerfeed/api-features/ingestion";
import { httpApi, observability } from "@hackerfeed/api-pipeline/http";
import {
	linkClientTrace,
	withoutIncomingTrace,
	withServerTraceId,
} from "@hackerfeed/runtime/client-trace";
import { getTraceId, logger } from "@hackerfeed/runtime/logger";
import { sentryDataCollection } from "@hackerfeed/runtime/sentry-data-collection";
import * as Sentry from "@sentry/cloudflare";
import { Cause, Effect } from "effect";
import {
	FetchHttpClient,
	HttpEffect,
	HttpServerRequest,
	HttpServerResponse,
} from "effect/http";
import { readConfig, type WorkerEnv } from "./config";
import { onlyFromOrigin } from "./cors";

function getSentrySampleRate(value: string | undefined, fallback: number) {
	if (!value) return fallback;

	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

const internalServerError = (cause: Cause.Cause<unknown>) =>
	Effect.gen(function* () {
		const request = yield* HttpServerRequest.HttpServerRequest;
		// Still inside Sentry's request span, so the issue, logs and spans share
		// the trace ID the browser reports.
		const traceId = logger.error("Unhandled API request error", {
			error: Cause.squash(cause),
			method: request.method,
			pathname: new URL(request.url, "http://api").pathname,
		});
		return HttpServerResponse.jsonUnsafe(
			{
				error: "Internal Server Error",
				message: "HackerFeed could not process this request.",
				traceId: traceId ?? null,
			},
			{ status: 500 },
		);
	});

const api = (env: WorkerEnv) =>
	Effect.flatMap(Effect.orDie(readConfig(env)), ({ workos, allowedOrigin }) =>
		httpApi({ workos, database: layerD1(env.DB) }).pipe(
			Effect.catchCause(internalServerError),
			onlyFromOrigin(allowedOrigin),
		),
	).pipe(Effect.provide(observability));

const worker = {
	async fetch(request, env) {
		linkClientTrace(request);
		const response = await HttpEffect.toWebHandler(api(env))(request);
		return withServerTraceId(response, getTraceId());
	},
	async scheduled(_controller, env) {
		await PaperIngestion.use((ingestion) => ingestion.run).pipe(
			Effect.provide(PaperIngestion.layer),
			Effect.provide([layerD1(env.DB), FetchHttpClient.layer, observability]),
			Effect.runPromise,
		);
	},
} satisfies ExportedHandler<WorkerEnv>;

const instrumentedWorker = Sentry.withSentry((env: WorkerEnv) => {
	if (!env.SENTRY_DSN) return undefined;

	return {
		dsn: env.SENTRY_DSN,
		environment: env.SENTRY_ENVIRONMENT ?? "production",
		tracesSampleRate: getSentrySampleRate(env.SENTRY_TRACES_SAMPLE_RATE, 0.1),
		dataCollection: sentryDataCollection,
	};
}, worker);

const instrumentedFetch =
	instrumentedWorker.fetch as ExportedHandlerFetchHandler<WorkerEnv>;

export default {
	...instrumentedWorker,
	fetch(request, env, context) {
		return instrumentedFetch.call(
			instrumentedWorker,
			withoutIncomingTrace(request),
			env,
			context,
		);
	},
} satisfies ExportedHandler<WorkerEnv>;
