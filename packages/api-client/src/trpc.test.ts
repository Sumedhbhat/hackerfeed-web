import { toUserMessage } from "@hackerfeed/error-policy";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTrpcClient } from "./trpc";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("createTrpcClient", () => {
	it("asks to sign in again when the API rejects the token before tRPC", async () => {
		vi.stubGlobal("fetch", async () =>
			Response.json({ error: "Unauthorized" }, { status: 401 }),
		);
		const client = createTrpcClient({
			apiUrl: "https://api.test",
			auth: { getHeaders: async () => ({}) },
		});
		const error = await client.account.me.query().catch((cause) => cause);

		expect(toUserMessage(error, "load")).toMatch(/sign in again/i);
	});
});
