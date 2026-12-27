import { TokenVerifier, type WorkosConfig } from "@hackerfeed/api-auth";
import { evaluateFeatureFlags } from "@hackerfeed/api-features/feature-flags";
import { Effect, Layer } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import type { SqlClient } from "effect/sql/SqlClient";
import { buildOnce } from "./build-once";
import { answerCalls, rpcServices } from "./rpc";

export { observability, observed } from "./observability";

export type HttpApiConfig = {
	workos: WorkosConfig;
	database: Layer.Layer<SqlClient>;
};

const unauthorized = HttpServerResponse.jsonUnsafe(
	{ error: "Unauthorized", message: "Sign in to use HackerFeed." },
	{
		status: 401,
		headers: { "WWW-Authenticate": 'Bearer realm="HackerFeed"' },
	},
);

const notFound = HttpServerResponse.jsonUnsafe(
	{ error: "Not Found" },
	{ status: 404 },
);

/**
 * The API: answers the current `HttpServerRequest`. Every request needs a
 * valid WorkOS access token; without one it gets 401 before any route runs.
 */
export const httpApi = ({ workos, database }: HttpApiConfig) =>
	Effect.gen(function* () {
		const request = yield* HttpServerRequest.HttpServerRequest;
		const tokens = yield* TokenVerifier;
		const workosUserId = yield* tokens.verify(request.headers.authorization);

		const { pathname } = new URL(request.url, "http://api");
		if (pathname === "/api/rpc/" && request.method === "POST")
			return yield* answerCalls(workosUserId);
		// Kept for tabs opened before featureFlags.get; remove after the next release.
		if (pathname === "/api/feature-flags" && request.method === "GET")
			return HttpServerResponse.jsonUnsafe(
				{ flags: evaluateFeatureFlags(workosUserId) },
				{ headers: { "Cache-Control": "no-store" } },
			);
		return notFound;
	}).pipe(
		Effect.catchTag("Unauthenticated", () => Effect.succeed(unauthorized)),
		Effect.provideContext(
			buildOnce(
				Layer.merge(
					TokenVerifier.layer(workos),
					Layer.provideMerge(rpcServices, database),
				),
			),
		),
	);
