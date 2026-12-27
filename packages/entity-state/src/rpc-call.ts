import { Context, Effect, Layer, ManagedRuntime } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
import { RpcClient, type RpcClientError, RpcSerialization } from "effect/rpc";
import type { Call } from "./client";
import { contract, type Procedures } from "./contract";

class Rpcs extends Context.Service<
	Rpcs,
	RpcClient.RpcClient.Flat<Procedures, RpcClientError.RpcClientError>
>()("@hackerfeed/entity-state/Rpcs") {
	static readonly layer = Layer.effect(
		Rpcs,
		RpcClient.make(contract, { flatten: true, disableTracing: true }),
	);
}

/** Calls one request may carry; the client splits more, and the API refuses them. */
export const MAX_CALLS_PER_REQUEST = 10;

/** Calls the API at `url` through `fetch`. Calls made in the same tick share one request, and each resolves as soon as its own answer arrives. */
export function createRpcCall({
	url,
	fetch,
}: {
	url: string;
	fetch: (request: Request) => Promise<Response>;
}): Call {
	const http = Layer.effect(
		HttpClient.HttpClient,
		Effect.map(HttpClient.HttpClient, (client) =>
			client.pipe(
				HttpClient.filterStatusOk,
				// The API's CORS rules refuse tracing headers.
				HttpClient.transformResponse(
					Effect.provideService(HttpClient.TracerPropagationEnabled, false),
				),
			),
		),
	).pipe(
		Layer.provide(FetchHttpClient.layer),
		Layer.provide(
			Layer.succeed(FetchHttpClient.Fetch, (input, init) =>
				fetch(new Request(input, init)),
			),
		),
	);
	const runtime = ManagedRuntime.make(
		Rpcs.layer.pipe(
			Layer.provide(
				RpcClient.layerProtocolHttp({
					url,
					batch: { window: 0, maxSize: MAX_CALLS_PER_REQUEST },
				}),
			),
			Layer.provide([http, RpcSerialization.layerNdjson]),
		),
	);
	return (tag, input, options) =>
		runtime.runPromise(
			Rpcs.use(
				(rpcs): Effect.Effect<unknown, unknown> => rpcs(tag, input as never),
			),
			options,
		);
}
