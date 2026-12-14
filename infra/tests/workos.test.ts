import * as Provider from "alchemy/Provider";
import * as Effect from "effect/Effect";
import { expect, it } from "vitest";
import {
	type CorsOrigin,
	type RedirectUri,
	signInProviders,
} from "../src/workos/sign-in.ts";
import { fakeWorkOS } from "./fake-workos.ts";

const CALLBACK = "https://web.example/auth/callback";

function setup() {
	const workos = fakeWorkOS();
	const run = <A>(
		use: (providers: {
			redirectUri: Provider.ProviderService<RedirectUri>;
			corsOrigin: Provider.ProviderService<CorsOrigin>;
		}) => Effect.Effect<A, unknown>,
	) =>
		Effect.runPromise(
			Effect.gen(function* () {
				return yield* use({
					redirectUri:
						yield* Provider.Provider<RedirectUri>("WorkOS.RedirectUri"),
					corsOrigin: yield* Provider.Provider<CorsOrigin>("WorkOS.CorsOrigin"),
				});
			}).pipe(
				Effect.provide(signInProviders),
				Effect.provide(workos.layer),
			) as Effect.Effect<A>,
		);
	return { tables: workos.tables, run };
}

const input = <P>(news: P, output?: unknown) =>
	({ id: "test", fqn: "test", news, olds: news, output }) as never;

it("creates a redirect URI once and makes it the default", async () => {
	const { tables, run } = setup();
	const props = { uri: CALLBACK, default: true };
	await run(({ redirectUri }) => redirectUri.reconcile(input(props)));
	await run(({ redirectUri }) => redirectUri.reconcile(input(props)));
	expect(tables["/user_management/redirect_uris"]).toEqual([
		{ id: "id_1", uri: CALLBACK, default: true },
	]);
});

it("finds a URI created in the dashboard past the first page", async () => {
	const { tables, run } = setup();
	tables["/user_management/redirect_uris"].push(
		...["a", "b", "c"].map((name) => ({
			id: name,
			uri: `https://${name}.example/cb`,
			default: false,
		})),
	);
	const found = await run(
		({ redirectUri }) =>
			redirectUri.read?.(input({ uri: "https://c.example/cb" })) ??
			Effect.undefined,
	);
	expect(found).toEqual({ redirectUriId: "c", uri: "https://c.example/cb" });
});

it("removes a redirect URI and tolerates one already gone", async () => {
	const { tables, run } = setup();
	const created = await run(({ redirectUri }) =>
		redirectUri.reconcile(input({ uri: CALLBACK })),
	);
	await run(({ redirectUri }) =>
		redirectUri.delete(input({ uri: CALLBACK }, created)),
	);
	await run(({ redirectUri }) =>
		redirectUri.delete(input({ uri: CALLBACK }, created)),
	);
	expect(tables["/user_management/redirect_uris"]).toEqual([]);
});

it("replaces a redirect URI whose address changes", async () => {
	const { run } = setup();
	const diff = await run(
		({ redirectUri }) =>
			redirectUri.diff?.({
				news: { uri: "https://new.example/cb" },
				olds: { uri: CALLBACK },
			} as never) ?? Effect.undefined,
	);
	expect(diff).toEqual({ action: "replace" });
});

it("allows a CORS origin once", async () => {
	const { tables, run } = setup();
	const props = { origin: "https://web.example" };
	await run(({ corsOrigin }) => corsOrigin.reconcile(input(props)));
	await run(({ corsOrigin }) => corsOrigin.reconcile(input(props)));
	expect(tables["/user_management/cors_origins"]).toEqual([
		{ id: "id_1", origin: "https://web.example" },
	]);
});
