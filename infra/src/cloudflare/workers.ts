import * as Cloudflare from "@alchemy.run/cloudflare";
import { adopt } from "alchemy/AdoptPolicy";
import * as Output from "alchemy/Output";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import type { StageConfig } from "../stages.ts";

export const API_BUNDLE = "../apps/api/dist/index.js";
export const WEB_BUNDLE = "../apps/web/dist/server/index.js";
export const WEB_ASSETS = "../apps/web/dist/client";

const runtime = {
	bundle: false,
	compatibility: { date: "2025-09-02", flags: ["nodejs_compat"] },
	observability: {
		enabled: true,
		headSamplingRate: 1,
		traces: { enabled: true, headSamplingRate: 1 },
	},
};

const sentry = (stage: StageConfig) =>
	Effect.gen(function* () {
		return {
			SENTRY_ENVIRONMENT: stage.environment,
			SENTRY_TRACES_SAMPLE_RATE: "0.1",
			SENTRY_RELEASE: yield* Config.String("SENTRY_RELEASE"),
			SENTRY_DSN: yield* Config.Redacted("SENTRY_DSN"),
		};
	});

export const pushKeys = Effect.gen(function* () {
	const publicKey = yield* Config.option(Config.String("VAPID_PUBLIC_KEY"));
	const privateKey = yield* Config.option(Config.Redacted("VAPID_PRIVATE_KEY"));
	const keys: Record<string, string | Redacted.Redacted<string>> = {};
	if (
		Option.isSome(publicKey) &&
		Option.isSome(privateKey) &&
		publicKey.value !== "" &&
		Redacted.value(privateKey.value) !== ""
	) {
		keys.VAPID_PUBLIC_KEY = publicKey.value;
		keys.VAPID_PRIVATE_KEY = privateKey.value;
	}
	return keys;
});

// Built by `nx run api:build`. The Worker that existed before Alchemy is
// adopted on the first deploy.
export const apiWorker = (
	stage: StageConfig,
	database: Cloudflare.D1.Database,
) =>
	Effect.gen(function* () {
		return yield* Cloudflare.Worker("Api", {
			...runtime,
			name: stage.workers.api,
			main: API_BUNDLE,
			crons: ["30 23 * * *", "*/5 * * * *"],
			env: {
				...(yield* sentry(stage)),
				DB: database,
				ALLOWED_ORIGIN: stage.webUrl,
				WORKOS_API_HOSTNAME: "api.workos.com",
				WORKOS_CLIENT_ID: yield* Config.Redacted("WORKOS_CLIENT_ID"),
				...(yield* pushKeys),
			},
		}).pipe(adopt(true));
	});

// Built by `nx run web:build` for the stage's Vite mode, which inlines the
// URLs and Sentry environment from apps/web/.env.<mode>. Binding the API's
// URL as well makes the API deploy first.
export const webWorker = (stage: StageConfig, api: Cloudflare.Worker) =>
	Effect.gen(function* () {
		return yield* Cloudflare.Worker("Web", {
			...runtime,
			name: stage.workers.web,
			main: WEB_BUNDLE,
			assets: WEB_ASSETS,
			env: {
				...(yield* sentry(stage)),
				VITE_API_URL: api.url.pipe(Output.map((url) => url ?? stage.apiUrl)),
				VITE_APP_TITLE: "Hacker Feed",
				VITE_SENTRY_TRACES_SAMPLE_RATE: "0.1",
				VITE_SENTRY_DSN: yield* Config.Redacted("SENTRY_DSN"),
				VITE_WORKOS_API_HOSTNAME: "api.workos.com",
				VITE_WORKOS_CLIENT_ID: yield* Config.Redacted("WORKOS_CLIENT_ID"),
			},
		}).pipe(adopt(true));
	});
