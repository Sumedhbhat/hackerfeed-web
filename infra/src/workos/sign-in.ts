import { isResolved } from "alchemy/Diff";
import * as Provider from "alchemy/Provider";
import { Resource, type ResourceClass } from "alchemy/Resource";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ignoreNotFound, listAll, WorkOSApi, WorkOSApiLive } from "./api.ts";

export interface RedirectUri
	extends Resource<
		"WorkOS.RedirectUri",
		{ uri: string; default?: boolean },
		{ workosId: string }
	> {}

export const RedirectUri = Resource<RedirectUri>("WorkOS.RedirectUri");

export interface CorsOrigin
	extends Resource<
		"WorkOS.CorsOrigin",
		{ origin: string },
		{ workosId: string }
	> {}

export const CorsOrigin = Resource<CorsOrigin>("WorkOS.CorsOrigin");

interface Listed {
	id: string;
	default?: boolean;
	[field: string]: unknown;
}

type Props = Record<string, unknown> & { default?: boolean };

// Redirect URIs and CORS origins are both lists in WorkOS, each entry keyed
// by one field. An entry that already exists is adopted, not duplicated.
const listedProvider = <R extends RedirectUri | CorsOrigin>(
	resource: ResourceClass<R>,
	path: string,
	key: string,
) =>
	Provider.effect(
		resource,
		Effect.gen(function* () {
			const api = yield* WorkOSApi;
			const find = (props: unknown) =>
				listAll<Listed>(path).pipe(
					Effect.map((all) =>
						all.find((item) => item[key] === (props as Props)[key]),
					),
					Effect.provideService(WorkOSApi, api),
				);
			return {
				diff: ({ news, olds }: { news: unknown; olds?: unknown }) =>
					Effect.sync(() =>
						isResolved(news) &&
						olds !== undefined &&
						(news as Props)[key] !== (olds as Props)[key]
							? { action: "replace" as const }
							: undefined,
					),
				read: ({ olds }: { olds: unknown }) =>
					find(olds).pipe(
						Effect.map((found) => found && { workosId: found.id }),
					),
				reconcile: ({ news }: { news?: Props }) =>
					Effect.gen(function* () {
						if (news === undefined) {
							return yield* Effect.die(
								new Error(`${resource.Type} needs props`),
							);
						}
						const found =
							(yield* find(news)) ??
							((yield* api.request("POST", path, {
								[key]: news[key],
							})) as Listed);
						if (news.default && !found.default) {
							yield* api.request("PATCH", `${path}/${found.id}`, {
								default: true,
							});
						}
						return { workosId: found.id };
					}),
				delete: ({ output }: { output: { workosId: string } }) =>
					ignoreNotFound(api.request("DELETE", `${path}/${output.workosId}`)),
			};
		}),
	);

const RedirectUriProvider = listedProvider(
	RedirectUri,
	"/user_management/redirect_uris",
	"uri",
);

const CorsOriginProvider = listedProvider(
	CorsOrigin,
	"/user_management/cors_origins",
	"origin",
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
