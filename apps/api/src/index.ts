import { layerD1 } from "@hackerfeed/api-database/client";
import { PaperIngestion } from "@hackerfeed/api-features/ingestion";
import {
	NotificationDelivery,
	WebPush,
} from "@hackerfeed/api-features/notifications";
import {
	httpApi,
	observability,
	observed,
} from "@hackerfeed/api-pipeline/http";
import {
	linkClientTrace,
	withoutIncomingTrace,
} from "@hackerfeed/runtime/client-trace";
import { getTraceId, logger } from "@hackerfeed/runtime/logger";
import { sentryDataCollection } from "@hackerfeed/runtime/sentry-data-collection";
import { SERVER_TRACE_ID_HEADER } from "@hackerfeed/runtime/trace-headers";
import * as Sentry from "@sentry/cloudflare";
import { Cause, Effect, Layer } from "effect";
import {
	FetchHttpClient,
	HttpEffect,
	HttpServerRequest,
	HttpServerResponse,
} from "effect/http";
import { readConfig, type WorkerEnv } from "./config";
import { onlyFromOrigin } from "./cors";

const INGESTION_CRON = "30 23 * * *";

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
	Effect.map(Effect.orDie(readConfig(env)), ({ workos, allowedOrigin }) =>
		httpApi({ workos, database: layerD1(env.DB) }).pipe(
			// Effect itself answers a browser that hung up.
			Effect.catchCauseIf(
				(cause) => !Cause.hasInterruptsOnly(cause),
				internalServerError,
			),
			onlyFromOrigin(allowedOrigin),
			observed,
		),
	);

/** One handler per isolate: `env.DB` is the same binding for all its requests. */
const handlers = new WeakMap<
	WorkerEnv["DB"],
	(request: Request) => Promise<Response>
>();

function handlerFor(env: WorkerEnv) {
	let handler = handlers.get(env.DB);
	if (!handler) {
		handler = HttpEffect.toWebHandler(Effect.runSync(api(env)));
		handlers.set(env.DB, handler);
	}
	return handler;
}

const webPush = Effect.fnUntraced(function* (env: WorkerEnv) {
	const { vapid, allowedOrigin } = yield* readConfig(env);
	const { publicKey, privateKey } = vapid;
	return publicKey && privateKey
		? WebPush.layer({ publicKey, privateKey, subject: allowedOrigin })
		: WebPush.off;
}, Effect.orDie);

const runJobs = Effect.fnUntraced(function* (cron: string, env: WorkerEnv) {
	if (cron === INGESTION_CRON)
		yield* PaperIngestion.use((ingestion) => ingestion.run).pipe(
			Effect.provide(PaperIngestion.layer),
		);
	yield* NotificationDelivery.use((delivery) => delivery.run()).pipe(
		Effect.provide(NotificationDelivery.layer),
		Effect.provide(Layer.unwrap(webPush(env))),
	);
});

const worker = {
	async fetch(request, env) {
		linkClientTrace(request);
		const response = await handlerFor(env)(request);
		const traceId = getTraceId();
		if (traceId) response.headers.set(SERVER_TRACE_ID_HEADER, traceId);
		return response;
	},
	async scheduled(controller, env) {
		await runJobs(controller.cron, env).pipe(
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
		// It would record push endpoints, which are secrets.
		integrations: (defaults) => defaults.filter(({ name }) => name !== "Fetch"),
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
