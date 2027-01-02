import {
	createFakeWorkos,
	createSigningKey,
} from "@hackerfeed/api-auth/testing";
import { createDatabaseContext } from "@hackerfeed/api-database/client";
import { startLocalD1 } from "@hackerfeed/api-database/testing";
import {
	createFakeFeeds,
	createFakeHackerNewsSearch,
	createFakeHuggingFace,
	createFakePushService,
	interceptExternalServices,
} from "@hackerfeed/api-features/testing";
import { test as base, type TestContext } from "vitest";
import { createTestApi } from "./api";
import { seedWorld } from "./world";

declare module "vitest" {
	interface TestTags {
		integration: "integration";
	}
}

export const INTEGRATION = { tags: ["integration" as const] };

function requireIntegrationTag(task: TestContext["task"]) {
	if (!task.tags?.includes("integration")) {
		throw new Error(
			`"${task.name}" uses integration services. Declare it with test(name, INTEGRATION, fn).`,
		);
	}
}

/**
 * The API's end-to-end test fixtures. A unit test asks for nothing and gets nothing.
 * An integration test (tagged with `INTEGRATION`) asks for what it uses:
 *
 * - `database`: the real schema on a local D1, emptied before each test.
 * - `api`: the API's request handler (`createHttpApi`) with real WorkOS
 *   token checks;
 *   `api.as("user_1")` is an API client signed in as that reader.
 * - `workos`, `huggingFace`, `hackerNews`, `pushService`: fakes for those
 *   services, with defaults a test can change (`huggingFace.failNext(503)`,
 *   `huggingFace.publish(...)`, `hackerNews.post(...)`,
 *   `pushService.respondTo(endpoint, 410)`).
 * - `feeds`: RSS sites under feeds.example.com (`feeds.publish(path, xml)`).
 * - `world`: the database already holding readers (`world.alice`, `world.bob`),
 *   shared stories and papers, and their saves, reads and appearance
 *   (`support/world.ts`). For a different one, call `seedWorld(ctx, changes)`.
 *
 * Asking for any of them turns the fakes on, so `fetch` never leaves them;
 * the local D1 boots only for `database` or `api`.
 * For a table of cases use `test.for(rows)(name, INTEGRATION, (row, ctx) => …)`;
 * `test.each` doesn't pass fixtures.
 */
export const test = base
	// biome-ignore lint/correctness/noEmptyPattern: Vitest reads a fixture's dependencies from its destructured context
	.extend("localD1", { scope: "worker" }, async ({}, { onCleanup }) => {
		const d1 = await startLocalD1();
		onCleanup(() => d1.close());
		return d1;
	})
	.extend("signingKey", { scope: "worker" }, () => createSigningKey())
	.extend("externalServices", ({ signingKey, task }, { onCleanup }) => {
		requireIntegrationTag(task);
		const services = {
			workos: createFakeWorkos(signingKey),
			huggingFace: createFakeHuggingFace(),
			feeds: createFakeFeeds(),
			hackerNews: createFakeHackerNewsSearch(),
			pushService: createFakePushService(),
		};
		onCleanup(interceptExternalServices(Object.values(services)));
		return services;
	})
	.extend("workos", ({ externalServices }) => externalServices.workos)
	.extend("huggingFace", ({ externalServices }) => externalServices.huggingFace)
	.extend("feeds", ({ externalServices }) => externalServices.feeds)
	.extend("hackerNews", ({ externalServices }) => externalServices.hackerNews)
	.extend("pushService", ({ externalServices }) => externalServices.pushService)
	.extend("database", async ({ localD1, externalServices: _ }) => {
		await localD1.wipe();
		return createDatabaseContext(localD1.binding);
	})
	.extend("api", ({ database, workos }) => createTestApi(workos, database))
	.extend("world", ({ api, database, huggingFace }) =>
		seedWorld({ api, database, huggingFace }),
	);
