import type * as Cloudflare from "@alchemy.run/cloudflare";
import * as Provider from "alchemy/Provider";
import type { ResourceClass } from "alchemy/Resource";
import * as Plan from "alchemy/Plan";
import { Stage } from "alchemy/Stage";
import { inMemoryState } from "alchemy/State/InMemoryState";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { afterEach, expect, it, vi } from "vitest";
import stack from "../alchemy.run.ts";

type Worker = Cloudflare.Worker;

const inert = vi.hoisted(() => ({
	reconcile: () => Effect.die("unexpected apply"),
	delete: () => Effect.die("unexpected delete"),
}));

vi.mock("@alchemy.run/cloudflare", async (load) => {
	const cf = await load<typeof import("@alchemy.run/cloudflare")>();
	return {
		...cf,
		state: inMemoryState,
		providers: () =>
			Layer.mergeAll(
				Layer.succeed(
					cf.CloudflareEnvironment,
					Effect.succeed({
						accountId: "test",
						type: "apiToken" as const,
						apiToken: Redacted.make("fake"),
						source: { type: "env" as const },
					}),
				),
				Provider.succeed(cf.D1.Database, inert),
				Provider.succeed(cf.ApiToken.AccountApiToken, inert),
				Provider.succeed(cf.Worker as unknown as ResourceClass<Worker>, {
					...inert,
					lookup: ({ name }) =>
						Effect.succeed({
							workerId: `${name}-id`,
							workerName: name,
						} as Worker["Attributes"]),
				}),
			),
	};
});

vi.mock("@alchemy.run/github", async (load) => {
	const gh = await load<typeof import("@alchemy.run/github")>();
	return {
		...gh,
		providers: () => Provider.succeed(gh.Secret, inert),
	};
});

afterEach(() => {
	vi.useRealTimers();
});

async function plan() {
	vi.setSystemTime(new Date("2026-12-14T10:00:00Z"));
	const planned = await Effect.runPromise(
		Effect.gen(function* () {
			const compiled = yield* stack;
			return yield* Plan.make(compiled).pipe(
				Effect.provideContext(compiled.services),
			);
		}).pipe(Effect.provideService(Stage, "prod"), Effect.scoped),
	);
	return (id: string) => planned.resources[id] as (typeof planned.resources)[string] & {
		props: Record<string, unknown>;
	};
}

it("protects the production database from deletion", async () => {
	const resource = await plan();
	expect(resource("Database").resource.RemovalPolicy).toBe("protect");
	expect(resource("Database").props).toMatchObject({
		name: "hackerfeed",
		readReplication: { mode: "disabled" },
	});
});

it("gives the deploy token account-wide Workers and D1 write, expiring after 90 days", async () => {
	const token = (await plan())("DeployToken-693").props;
	expect(token.policies).toEqual([
		{
			effect: "allow",
			permissionGroups: ["Workers Scripts Write", "D1 Write"],
			resources: { "com.cloudflare.api.account.test": "*" },
		},
	]);
	expect(token.expiresOn).toBe("2027-03-03T00:00:00.000Z");
});

it("limits the preview token to the web Worker", async () => {
	const token = (await plan())("PreviewToken-693").props;
	expect(token.policies).toEqual([
		{
			effect: "allow",
			permissionGroups: ["Individual Workers Editor"],
			resources: {
				"com.cloudflare.api.account.test": {
					"com.cloudflare.edge.worker.script.hackerfeed-web-id": "*",
				},
			},
		},
	]);
});

it("hands PRs only the preview token, through the preview environment", async () => {
	const secret = (await plan())("PreviewTokenSecret").resource.Props;
	expect(secret.name).toBe("CLOUDFLARE_API_TOKEN");
	expect(secret.environment).toBe("preview");
	expect(secret.value.expr.src.FQN).toBe("PreviewToken-693");
});
