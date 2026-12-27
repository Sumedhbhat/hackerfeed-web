import { createApiClient } from "@hackerfeed/entity-state/client";
import { createRpcCall } from "@hackerfeed/entity-state/rpc-call";
import { Effect } from "effect";
import { HttpEffect, HttpServerResponse } from "effect/http";
import { expect, it } from "vitest";
import { onlyFromOrigin } from "./cors";

const FRONTEND = "https://hackerfeed-web.example.workers.dev";

it("lets the browser send every header the API client sets", async () => {
	const handle = HttpEffect.toWebHandler(
		Effect.succeed(HttpServerResponse.empty()).pipe(onlyFromOrigin(FRONTEND)),
	);
	const requests: Request[] = [];
	const client = createApiClient(
		createRpcCall({
			url: "https://api.example/api/rpc",
			fetch: async (request) => {
				requests.push(request);
				return new Response(null, { status: 503 });
			},
		}),
	);
	await Promise.allSettled([client.settings.get(), client.favorites.list()]);

	const [request] = requests;
	if (!request) throw new Error("The client sent no request");
	const preflight = await handle(
		new Request(request.url, {
			method: "OPTIONS",
			headers: { Origin: FRONTEND },
		}),
	);
	const allowed = preflight.headers
		.get("Access-Control-Allow-Headers")
		?.split(", ");
	expect(allowed).toEqual(expect.arrayContaining([...request.headers.keys()]));
});
