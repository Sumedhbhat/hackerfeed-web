import { isResolved } from "alchemy/Diff";
import * as Provider from "alchemy/Provider";
import { Resource } from "alchemy/Resource";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ignoreNotFound, listAll, WorkOSApi, WorkOSApiLive } from "./api.ts";

interface RedirectUriObject {
	id: string;
	uri: string;
	default: boolean;
}

interface CorsOriginObject {
	id: string;
	origin: string;
}

export interface RedirectUri
	extends Resource<
		"WorkOS.RedirectUri",
		{ uri: string; default?: boolean },
		{ redirectUriId: string; uri: string }
	> {}

export const RedirectUri = Resource<RedirectUri>("WorkOS.RedirectUri");

export interface CorsOrigin
	extends Resource<
		"WorkOS.CorsOrigin",
		{ origin: string },
		{ corsOriginId: string; origin: string }
	> {}

export const CorsOrigin = Resource<CorsOrigin>("WorkOS.CorsOrigin");

const REDIRECT_URIS = "/user_management/redirect_uris";
const CORS_ORIGINS = "/user_management/cors_origins";

const findRedirectUri = (uri: string) =>
	listAll<RedirectUriObject>(REDIRECT_URIS).pipe(
		Effect.map((all) => all.find((item) => item.uri === uri)),
	);

const findCorsOrigin = (origin: string) =>
	listAll<CorsOriginObject>(CORS_ORIGINS).pipe(
		Effect.map((all) => all.find((item) => item.origin === origin)),
	);

const RedirectUriProvider = Provider.effect(
	RedirectUri,
	Effect.gen(function* () {
		const api = yield* WorkOSApi;
		const provide = Effect.provideService(WorkOSApi, api);
		const attributes = (item: RedirectUriObject) => ({
			redirectUriId: item.id,
			uri: item.uri,
		});
		return {
			diff: ({ news, olds }) =>
				Effect.sync(() =>
					isResolved(news) && olds !== undefined && news.uri !== olds.uri
						? { action: "replace" as const }
						: undefined,
				),
			read: Effect.fn(function* ({ olds }) {
				const found = yield* provide(
					findRedirectUri((olds as RedirectUri["Props"]).uri),
				);
				return found && attributes(found);
			}),
			reconcile: Effect.fn(function* ({ news }) {
				const found =
					(yield* provide(findRedirectUri(news.uri))) ??
					((yield* api.request("POST", REDIRECT_URIS, {
						uri: news.uri,
					})) as RedirectUriObject);
				if (news.default && !found.default) {
					yield* api.request("PATCH", `${REDIRECT_URIS}/${found.id}`, {
						default: true,
					});
				}
				return attributes(found);
			}),
			delete: Effect.fn(function* ({ output }) {
				yield* ignoreNotFound(
					api.request("DELETE", `${REDIRECT_URIS}/${output.redirectUriId}`),
				);
			}),
		};
	}),
);

const CorsOriginProvider = Provider.effect(
	CorsOrigin,
	Effect.gen(function* () {
		const api = yield* WorkOSApi;
		const provide = Effect.provideService(WorkOSApi, api);
		const attributes = (item: CorsOriginObject) => ({
			corsOriginId: item.id,
			origin: item.origin,
		});
		return {
			diff: ({ news, olds }) =>
				Effect.sync(() =>
					isResolved(news) && olds !== undefined && news.origin !== olds.origin
						? { action: "replace" as const }
						: undefined,
				),
			read: Effect.fn(function* ({ olds }) {
				const found = yield* provide(
					findCorsOrigin((olds as CorsOrigin["Props"]).origin),
				);
				return found && attributes(found);
			}),
			reconcile: Effect.fn(function* ({ news }) {
				const found =
					(yield* provide(findCorsOrigin(news.origin))) ??
					((yield* api.request("POST", CORS_ORIGINS, {
						origin: news.origin,
					})) as CorsOriginObject);
				return attributes(found);
			}),
			delete: Effect.fn(function* ({ output }) {
				yield* ignoreNotFound(
					api.request("DELETE", `${CORS_ORIGINS}/${output.corsOriginId}`),
				);
			}),
		};
	}),
);

export const signInProviders = Layer.mergeAll(
	RedirectUriProvider,
	CorsOriginProvider,
);

export const providers = () =>
	signInProviders.pipe(Layer.provide(WorkOSApiLive));

// The first redirect URI is the default. Each URI and origin is its own
// resource, so removing one from the list removes it from WorkOS.
const slug = (url: string) =>
	url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "-");

export const signIn = (props: {
	redirectUris: string[];
	corsOrigins: string[];
}) =>
	Effect.gen(function* () {
		for (const [index, uri] of props.redirectUris.entries()) {
			yield* RedirectUri(`RedirectUri-${slug(uri)}`, {
				uri,
				default: index === 0,
			});
		}
		for (const origin of props.corsOrigins) {
			yield* CorsOrigin(`CorsOrigin-${slug(origin)}`, { origin });
		}
	});
