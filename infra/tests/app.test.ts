import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { describe, expect, it } from "vitest";
import app from "../app.run.ts";
import { stages } from "../src/stages.ts";
import { plan } from "./plan.ts";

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
		const databases = (id: string) =>
			Object.entries(
				resource(id).props.env as Record<string, { src?: { Type?: string } }>,
			)
				.filter(([, value]) => value?.src?.Type === "Cloudflare.D1Database")
				.map(([name]) => name);
		expect(databases("Api")).toEqual(["DB"]);
		expect(databases("Web")).toEqual([]);
	});

	it("accepts API calls only from its own web app", async () => {
		const env = (await planned())("Api").props.env as Record<string, unknown>;
		expect(env.ALLOWED_ORIGIN).toBe(stage.webUrl);
		expect(env.SENTRY_ENVIRONMENT).toBe(stage.sentryEnvironment);
	});

	it("uploads the Wrangler-built bundles with the runtime they were built for", async () => {
		const resource = await planned();
		for (const id of ["Api", "Web"]) {
			expect(resource(id).props).toMatchObject({
				bundle: false,
				compatibility: { date: "2025-09-02", flags: ["nodejs_compat"] },
			});
		}
		expect(resource("Api").props.crons).toEqual(["30 23 * * *"]);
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
			VITE_SENTRY_ENVIRONMENT: stage.sentryEnvironment,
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
