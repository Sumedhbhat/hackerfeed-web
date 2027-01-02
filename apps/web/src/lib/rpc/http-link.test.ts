import { classifyApiError, getServerTraceId } from "@hackerfeed/error-policy";
import { createORPCClient } from "@orpc/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ApiClient, createHttpLink } from "./http-link";

const SERVER_TRACE_ID = "fedcba9876543210fedcba9876543210";
const OTHER_TRACE_ID = "0123456789abcdef0123456789abcdef";

afterEach(() => {
	vi.unstubAllGlobals();
});

function clientAnswering(respond: (request: Request) => Response) {
	const fetchMock = vi.fn(async (request: Request) => respond(request));
	vi.stubGlobal("fetch", fetchMock);
	let refreshes = 0;
	const client: ApiClient = createORPCClient(
		createHttpLink("https://api.test", async () => ({
			Authorization: `Bearer token-${++refreshes}`,
		})),
	);
	return { client, fetchMock };
}

const notFound = {
	json: { defined: false, code: "NOT_FOUND", status: 404, message: "x" },
};

describe("one call", () => {
	it("names the API gate's own 401 UNAUTHORIZED", async () => {
		const { client } = clientAnswering(() =>
			Response.json({ error: "Unauthorized" }, { status: 401 }),
		);
		const error = await client.settings.get().catch((cause) => cause);

		expect(classifyApiError(error)).toEqual({
			kind: "known",
			code: "UNAUTHORIZED",
			status: 401,
		});
	});

	it("keeps the Worker's trace ID with the error it answered", async () => {
		const { client } = clientAnswering(() =>
			Response.json(notFound, {
				status: 404,
				headers: { "x-sentry-trace-id": SERVER_TRACE_ID },
			}),
		);
		const error = await client.palettes
			.delete({ id: crypto.randomUUID() })
			.catch((cause) => cause);

		expect(classifyApiError(error)).toMatchObject({ code: "NOT_FOUND" });
		expect(getServerTraceId(error)).toBe(SERVER_TRACE_ID);
	});
});

describe("calls made together", () => {
	it("share one request and still get their own results", async () => {
		const { client, fetchMock } = clientAnswering(() =>
			Response.json(
				[
					{ index: 0, status: 200, body: { json: [] } },
					{
						index: 1,
						status: 404,
						headers: { "x-sentry-trace-id": OTHER_TRACE_ID },
						body: notFound,
					},
				],
				{ status: 207 },
			),
		);

		const [palettes, deleted] = await Promise.allSettled([
			client.palettes.list(),
			client.palettes.delete({ id: crypto.randomUUID() }),
		]);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [request] = fetchMock.mock.calls[0] ?? [];
		expect(new URL(request?.url ?? "").pathname).toBe("/api/rpc/__batch__");
		expect(request?.headers.get("Authorization")).toBe("Bearer token-1");
		expect(await request?.text()).not.toMatch(/authorization/i);
		expect(palettes).toEqual({ status: "fulfilled", value: [] });
		expect(deleted.status).toBe("rejected");
		const error = deleted.status === "rejected" ? deleted.reason : undefined;
		expect(classifyApiError(error)).toMatchObject({ code: "NOT_FOUND" });
		expect(getServerTraceId(error)).toBe(OTHER_TRACE_ID);
	});

	it("each get UNAUTHORIZED when the API turns the batch away", async () => {
		const { client } = clientAnswering(() =>
			Response.json(
				{ error: "Unauthorized" },
				{ status: 401, headers: { "x-sentry-trace-id": SERVER_TRACE_ID } },
			),
		);

		const results = await Promise.allSettled([
			client.settings.get(),
			client.palettes.list(),
		]);

		for (const result of results) {
			expect(result.status).toBe("rejected");
			const error = result.status === "rejected" ? result.reason : undefined;
			expect(classifyApiError(error)).toEqual({
				kind: "known",
				code: "UNAUTHORIZED",
				status: 401,
			});
			expect(getServerTraceId(error)).toBe(SERVER_TRACE_ID);
		}
	});
});
