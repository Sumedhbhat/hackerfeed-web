import {
	CLIENT_TRACE_HEADER,
	SERVER_TRACE_ID_HEADER,
} from "@hackerfeed/runtime/trace-headers";
import { Effect } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";

const PREFLIGHT_MAX_AGE_SECONDS = 86_400;

/**
 * Serves only requests sent from the HackerFeed frontend: any other `Origin`,
 * or none, gets 403 before the API runs.
 */
export const onlyFromOrigin =
	(allowedOrigin: string) =>
	<E, R>(api: Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>) =>
		Effect.gen(function* () {
			const request = yield* HttpServerRequest.HttpServerRequest;
			if (request.headers.origin !== allowedOrigin)
				return HttpServerResponse.jsonUnsafe(
					{ error: "Forbidden" },
					{ status: 403 },
				);
			if (request.method === "OPTIONS")
				return HttpServerResponse.empty({
					status: 204,
					headers: {
						"Access-Control-Allow-Origin": allowedOrigin,
						"Access-Control-Allow-Methods": "GET, POST",
						"Access-Control-Allow-Headers": `authorization, content-type, ${CLIENT_TRACE_HEADER}`,
						"Access-Control-Max-Age": String(PREFLIGHT_MAX_AGE_SECONDS),
						Vary: "Origin",
					},
				});
			return HttpServerResponse.setHeaders(yield* api, {
				"Access-Control-Allow-Origin": allowedOrigin,
				"Access-Control-Expose-Headers": SERVER_TRACE_ID_HEADER,
				Vary: "Origin",
			});
		});
