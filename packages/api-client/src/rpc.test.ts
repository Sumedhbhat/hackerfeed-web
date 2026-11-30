import { classifyApiError, getServerTraceId } from "@hackerfeed/error-policy";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "./rpc";

const SERVER_TRACE_ID = "fedcba9876543210fedcba9876543210";

afterEach(() => {
	vi.unstubAllGlobals();
});

function clientAnswering(response: Response) {
	vi.stubGlobal("fetch", async () => response);
	return createApiClient({
		apiUrl: "https://api.test",
		auth: { getHeaders: async () => ({}) },
	});
}

describe("createApiClient", () => {
	it("names the API gate's own 401 UNAUTHORIZED", async () => {
		const client = clientAnswering(
			Response.json({ error: "Unauthorized" }, { status: 401 }),
		);
		const error = await client.account.me().catch((cause) => cause);

		expect(classifyApiError(error)).toEqual({
			kind: "known",
			code: "UNAUTHORIZED",
			status: 401,
		});
	});

	it("keeps the Worker's trace ID with the error it answered", async () => {
		const client = clientAnswering(
			Response.json(
				{
					json: {
						defined: false,
						code: "NOT_FOUND",
						status: 404,
						message: "x",
					},
				},
				{ status: 404, headers: { "x-sentry-trace-id": SERVER_TRACE_ID } },
			),
		);
		const error = await client.palettes
			.delete({ id: crypto.randomUUID() })
			.catch((cause) => cause);

		expect(classifyApiError(error)).toMatchObject({ code: "NOT_FOUND" });
		expect(getServerTraceId(error)).toBe(SERVER_TRACE_ID);
	});
});
