import type * as Cloudflare from "@alchemy.run/cloudflare";
import * as Provider from "alchemy/Provider";
import { Random } from "alchemy/Random";
import type { ResourceClass } from "alchemy/Resource";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { vi } from "vitest";

type Worker = Cloudflare.Worker;

const inert = vi.hoisted(() => ({
	reconcile: () => Effect.die("unexpected apply"),
	delete: () => Effect.die("unexpected delete"),
}));

vi.mock("@alchemy.run/cloudflare", async (load) => {
	const cf = await load<typeof import("@alchemy.run/cloudflare")>();
	return {
		...cf,
		state: (await import("alchemy/State/InMemoryState")).inMemoryState,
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
				Provider.succeed(Random, inert),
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

vi.mock("alchemy/State/LocalState", async () => ({
	localState: (await import("alchemy/State/InMemoryState")).inMemoryState,
}));

vi.mock("@alchemy.run/github", async (load) => {
	const gh = await load<typeof import("@alchemy.run/github")>();
	return {
		...gh,
		providers: () =>
			Layer.mergeAll(
				Provider.succeed(gh.Secret, inert),
				Provider.succeed(gh.Environment, inert),
				Provider.succeed(gh.Ruleset, inert),
				Provider.succeed(gh.Collaborator, inert),
			),
	};
});

vi.mock("../src/workos/api.ts", async (load) => {
	const api = await load<typeof import("../src/workos/api.ts")>();
	const { fakeWorkOS } = await import("./fake-workos.ts");
	return { ...api, WorkOSApiLive: fakeWorkOS().layer };
});

for (const [name, value] of Object.entries({
	SENTRY_RELEASE: "abc123",
	SENTRY_DSN: "https://key@sentry.example/1",
	WORKOS_CLIENT_ID: "client_test",
	ALCHEMY_GITHUB_APP_ID: "4242",
	PR_NUMBER: "17",
	HEAD_SHA: "f00d",
})) {
	vi.stubEnv(name, value);
}
