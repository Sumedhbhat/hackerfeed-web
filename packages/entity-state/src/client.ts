import type { Rpc } from "effect/rpc";
import type { Procedures } from "./contract";

export type CallOptions = { signal?: AbortSignal };

/** Sends one call to the API: over HTTP, or to the demo's in-browser copy. */
export type Call = (
	tag: Procedures["_tag"],
	input: unknown,
	options?: CallOptions,
) => Promise<unknown>;

type Method<P extends Rpc.Any> = (
	...args: Rpc.Payload<P> extends void
		? [input?: undefined, options?: CallOptions]
		: [input: Rpc.PayloadConstructor<P>, options?: CallOptions]
) => Promise<Rpc.Success<P>>;

type Domain = Procedures["_tag"] extends infer Tag
	? Tag extends `${infer Name}.${string}`
		? Name
		: never
	: never;

/** The API as promises: `client.favorites.list()`. */
export type ApiClient = {
	[D in Domain]: {
		[P in Procedures as P["_tag"] extends `${D}.${infer Name}`
			? Name
			: never]: Method<P>;
	};
};

export function createApiClient(call: Call): ApiClient {
	const domains = new Proxy(
		{},
		{
			get: (_, domain: string) =>
				new Proxy(
					{},
					{
						get:
							(_, name: string) => (input?: unknown, options?: CallOptions) =>
								call(`${domain}.${name}` as Procedures["_tag"], input, options),
					},
				),
		},
	);
	return domains as ApiClient;
}
