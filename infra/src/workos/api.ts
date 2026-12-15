import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

export class WorkOSError extends Data.TaggedError("WorkOSError")<{
	status: number;
	message: string;
}> {}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export class WorkOSApi extends Context.Service<
	WorkOSApi,
	{
		request: (
			method: Method,
			path: string,
			body?: object,
		) => Effect.Effect<unknown, WorkOSError>;
	}
>()("WorkOSApi") {}

// The key is read per request, so commands that never call WorkOS, such as
// `alchemy state bootstrap`, run without it.
const apiKey = Config.Redacted("WORKOS_API_KEY").pipe(
	Effect.mapError(
		() => new WorkOSError({ status: 0, message: "WORKOS_API_KEY is not set" }),
	),
);

const send = (method: Method, path: string, body?: object) =>
	Effect.flatMap(apiKey, (key) =>
		Effect.tryPromise({
			try: async (signal) => {
				const response = await fetch(`https://api.workos.com${path}`, {
					method,
					signal,
					headers: {
						authorization: `Bearer ${Redacted.value(key)}`,
						"content-type": "application/json",
					},
					body: body && JSON.stringify(body),
				});
				if (!response.ok) {
					throw new WorkOSError({
						status: response.status,
						message: `WorkOS ${method} ${path} failed with ${response.status}`,
					});
				}
				return response.status === 204 ? undefined : response.json();
			},
			catch: (error) =>
				error instanceof WorkOSError
					? error
					: new WorkOSError({ status: 0, message: String(error) }),
		}),
	);

export const WorkOSApiLive = Layer.succeed(WorkOSApi, { request: send });

interface Page<T> {
	data: T[];
	list_metadata: { after: string | null };
}

export const listAll = <T>(path: string) =>
	Effect.gen(function* () {
		const api = yield* WorkOSApi;
		const items: T[] = [];
		let after: string | null = null;
		do {
			const query: string = after ? `&after=${after}` : "";
			const page = (yield* api.request(
				"GET",
				`${path}?limit=100&order=asc${query}`,
			)) as Page<T>;
			items.push(...page.data);
			after = page.list_metadata.after;
		} while (after);
		return items;
	});

export const ignoreNotFound = <A, R>(
	effect: Effect.Effect<A, WorkOSError, R>,
) =>
	effect.pipe(
		Effect.catchIf(
			(error) => error.status === 404,
			() => Effect.void,
		),
	);
