import { createDatabaseContext } from "@hackerfeed/api-database/client";
import { startLocalD1 } from "@hackerfeed/api-database/testing";
import { test as base, type TestContext } from "vitest";
import {
	createFakeHackerNewsSearch,
	createFakeHuggingFace,
	createFakePushService,
	interceptExternalServices,
} from "./testing/external-services";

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
 * Fixtures for testing a domain below the API's HTTP layer. An integration
 * test (tagged with `INTEGRATION`) asks for what it uses:
 *
 * - `database`: the real schema on a local D1, emptied before each test.
 * - `huggingFace`: a fake Hugging Face (`huggingFace.failNext(503)`,
 *   `huggingFace.publish(...)`).
 * - `hackerNews`: a fake Hacker News search (`hackerNews.post(...)`).
 * - `pushService`: a fake browser push service (`pushService.requests`,
 *   `pushService.respondTo(endpoint, 410)`).
 *
 * Asking for any of them turns the fakes on, so `fetch` never leaves the machine.
 *
 * Tests that call the API as a reader live in packages/api/pipeline.
 */
export const test = base
	// biome-ignore lint/correctness/noEmptyPattern: Vitest reads a fixture's dependencies from its destructured context
	.extend("localD1", { scope: "worker" }, async ({}, { onCleanup }) => {
		const d1 = await startLocalD1();
		onCleanup(() => d1.close());
		return d1;
	})
	.extend("externalServices", ({ task }, { onCleanup }) => {
		requireIntegrationTag(task);
		const services = {
			huggingFace: createFakeHuggingFace(),
			hackerNews: createFakeHackerNewsSearch(),
			pushService: createFakePushService(),
		};
		onCleanup(interceptExternalServices(Object.values(services)));
		return services;
	})
	.extend("huggingFace", ({ externalServices }) => externalServices.huggingFace)
	.extend("hackerNews", ({ externalServices }) => externalServices.hackerNews)
	.extend("pushService", ({ externalServices }) => externalServices.pushService)
	.extend("database", async ({ localD1, externalServices: _ }) => {
		await localD1.wipe();
		return createDatabaseContext(localD1.binding);
	});
