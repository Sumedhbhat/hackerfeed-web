import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import app from "../app.run.ts";
import { pushKeys } from "../src/cloudflare/workers.ts";
import { stages } from "../src/stages.ts";
import { bindingsOf, plan } from "./plan.ts";

const viteMode = { dev: "dev", prod: "production" } as const;

describe.each(Object.values(stages))("the $name stage", (stage) => {
	const planned = () => plan(app as never, stage.name);

	it("keeps its own database, protected from deletion", async () => {
		const database = (await planned())("Database");
		expect(database.resource.RemovalPolicy).toBe("protect");
		expect(database.props).toMatchObject({
			name: stage.database,
			migrations: "../packages/api/database/dist/migrations",
		});
	});

	it("binds the database to the API only", async () => {
		const resource = await planned();
		const d1 = "Cloudflare.D1Database";
		expect(bindingsOf(resource("Api"), d1)).toEqual(["DB"]);
		expect(bindingsOf(resource("Web"), d1)).toEqual([]);
	});

	it("accepts API calls only from its own web app", async () => {
		const env = (await planned())("Api").props.env as Record<string, unknown>;
		expect(env.ALLOWED_ORIGIN).toBe(stage.webUrl);
		expect(env.SENTRY_ENVIRONMENT).toBe(stage.environment);
	});

	it("uploads the built bundles with the runtime they were built for", async () => {
		const resource = await planned();
		for (const id of ["Api", "Web"]) {
			expect(resource(id).props).toMatchObject({
				bundle: false,
				compatibility: { date: "2025-09-02", flags: ["nodejs_compat"] },
			});
		}
		expect(resource("Api").props.crons).toEqual(["30 23 * * *", "*/5 * * * *"]);
		expect(resource("Web").props.name).toBe(stage.workers.web);
	});

	it("registers its sign-in callback with WorkOS as the default", async () => {
		const resource = await planned();
		const uris = resource.ids
			.filter((id) => id.startsWith("RedirectUri-"))
			.map((id) => resource(id).props);
		expect(uris).toContainEqual({
			uri: `${stage.webUrl}/auth/callback`,
			default: true,
		});
		expect(uris.filter((uri) => uri.default)).toHaveLength(1);
	});

	it("builds the web app against its own API and callback", () => {
		const file = readFileSync(
			`../apps/web/.env.${viteMode[stage.name]}`,
			"utf8",
		);
		expect(parseEnv(file)).toEqual({
			VITE_API_URL: stage.apiUrl,
			VITE_WORKOS_REDIRECT_URI: `${stage.webUrl}/auth/callback`,
			VITE_SENTRY_ENVIRONMENT: stage.environment,
		});
	});
});

it("lets only local development sign in to dev", () => {
	expect(stages.prod.signIn.redirectUris).toEqual([
		`${stages.prod.webUrl}/auth/callback`,
	]);
	expect(stages.dev.signIn.corsOrigins).toContain("http://localhost:3000");
});

it("refuses to deploy an unknown stage", async () => {
	await expect(plan(app as never, "live_someone")).rejects.toThrow(
		/Unknown stage/,
	);
});

it.for([
	{ env: {}, bound: false },
	{ env: { VAPID_PUBLIC_KEY: "public" }, bound: false },
	{ env: { VAPID_PRIVATE_KEY: "private" }, bound: false },
	{ env: { VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "" }, bound: false },
	{ env: { VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "private" }, bound: false },
	{
		env: { VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" },
		bound: true,
	},
])(
	"binds the push keys only when both are set: $env",
	async ({ env, bound }) => {
		const keys = await Effect.runPromise(
			pushKeys.pipe(
				Effect.provideService(
					ConfigProvider.ConfigProvider,
					ConfigProvider.fromEnvRecord(env),
				),
			),
		);
		expect(Object.keys(keys)).toEqual(
			bound ? ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"] : [],
		);
	},
);
