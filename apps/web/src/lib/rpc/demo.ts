import { createAppRouter } from "@hackerfeed/backend/rpc/router";
import { createRouterClient } from "@orpc/server";
import { demoUser } from "#/demo-data/database/app-users";
import { createDemoDatabase } from "./demo-database";

/** The API's own router over the in-memory database, signed in as the demo reader. */
export async function createDemoApi() {
	const database = await createDemoDatabase();
	return createRouterClient(createAppRouter(), {
		context: { database, user: { workosUserId: demoUser.workosUserId } },
	});
}

let browserApi: ReturnType<typeof createDemoApi> | undefined;

/** One database per browser page. A reload discards every change. */
export async function callDemoApi(path: readonly string[], input: unknown) {
	if (typeof window === "undefined")
		throw new Error("Demo state is browser-only");
	browserApi ??= createDemoApi();
	const procedure = path.reduce<unknown>(
		(node, key) => (node as Record<string, unknown>)[key],
		await browserApi,
	) as (input: unknown) => Promise<unknown>;
	return procedure(input);
}
