import { createInMemoryApi } from "@hackerfeed/api-pipeline/in-memory";
import { type Call, createApiClient } from "@hackerfeed/entity-state/client";
import { createRpcCall } from "@hackerfeed/entity-state/rpc-call";
import { demoUser } from "#/demo-data/entities/app-users";
import { createDemoDatabase } from "./demo-database";

/** Calls the API itself, running in this browser over a fresh copy of the fixtures. */
export async function createDemoCall(): Promise<Call> {
	if (typeof window === "undefined")
		throw new Error("Demo state is browser-only");
	return createRpcCall({
		url: "http://demo.invalid/api/rpc",
		fetch: createInMemoryApi(await createDemoDatabase(), demoUser.workosUserId),
	});
}

export const createDemoApi = async () =>
	createApiClient(await createDemoCall());
