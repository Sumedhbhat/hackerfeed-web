import { createApiClient } from "@hackerfeed/entity-state/client";
import { classifyApiError, getServerTraceId } from "@hackerfeed/error-policy";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpCall } from "./http-call";

const SERVER_TRACE_ID = "fedcba9876543210fedcba9876543210";

afterEach(() => {
	vi.unstubAllGlobals();
});

const answer = (answers: unknown[]) =>
	new Response(answers.map((value) => `${JSON.stringify(value)}\n`).join(""));

type SentCall = { id: string; tag: string };

function clientAnswering(
	respond: (calls: SentCall[]) => Response | Promise<Response>,
) {
	const fetchMock = vi.fn(async (request: Request) => {
		const body = await request.clone().text();
		return respond(
			body
				.trim()
				.split("\n")
				.map((line) => JSON.parse(line)),
		);
	});
	vi.stubGlobal("fetch", fetchMock);
	let refreshes = 0;
	const client = createApiClient(
		createHttpCall("https://api.test", async () => ({
			Authorization: `Bearer token-${++refreshes}`,
		})),
	);
	return { client, fetchMock };
}

const failWith = ({ id }: SentCall, error: Record<string, unknown>) => ({
	_tag: "Exit",
	requestId: id,
	exit: { _tag: "Failure", cause: [{ _tag: "Fail", error }] },
});

const dieWith = ({ id }: SentCall, traceId?: string) => ({
	_tag: "Exit",
	requestId: id,
	exit: {
		_tag: "Failure",
		cause: [{ _tag: "Die", defect: { _tag: "InternalError", traceId } }],
	},
});

const succeedWith = ({ id }: SentCall, value: unknown) => ({
	_tag: "Exit",
	requestId: id,
	exit: { _tag: "Success", value },
});

const deletePalette = { id: "3f0e7c0a-5b0e-4f43-9d0b-1c2d3e4f5a6b" };

describe("one call", () => {
	it("names a request that never reached the API", async () => {
		const { client } = clientAnswering(() => {
			throw new TypeError("Failed to fetch");
		});
		const error = await client.settings.get().catch((cause) => cause);

		expect(classifyApiError(error)).toEqual({ kind: "network" });
	});

	it("names the contract's error", async () => {
		const { client } = clientAnswering((calls) =>
			answer(
				calls.map((call) =>
					failWith(call, { _tag: "PaperNotFound", arxivId: "2607.00001" }),
				),
			),
		);
		const error = await client.paperFavorites
			.add({ arxivId: "2607.00001" })
			.catch((cause) => cause);

		expect(classifyApiError(error)).toEqual({
			kind: "api",
			tag: "PaperNotFound",
		});
	});

	it("keeps the Worker's trace ID with an internal error", async () => {
		const { client } = clientAnswering((calls) =>
			answer(calls.map((call) => dieWith(call, SERVER_TRACE_ID))),
		);
		const error = await client.favorites.clear().catch((cause) => cause);

		expect(classifyApiError(error)).toEqual({ kind: "http", status: 500 });
		expect(getServerTraceId(error)).toBe(SERVER_TRACE_ID);
	});
});

describe("calls made together", () => {
	it("share one request and still get their own results", async () => {
		const { client, fetchMock } = clientAnswering((calls) =>
			answer(
				calls.map((call) =>
					call.tag === "palettes.list" ? succeedWith(call, []) : dieWith(call),
				),
			),
		);

		const [palettes, deleted] = await Promise.allSettled([
			client.palettes.list(),
			client.palettes.delete(deletePalette),
		]);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [request] = fetchMock.mock.calls[0] ?? [];
		expect(request?.headers.get("Authorization")).toBe("Bearer token-1");
		expect(await request?.text()).not.toMatch(/authorization/i);
		expect(palettes).toEqual({ status: "fulfilled", value: [] });
		expect(deleted.status).toBe("rejected");
	});

	it("name a connection that drops before every answer arrived", async () => {
		const { client } = clientAnswering(([first]) => {
			const line = `${JSON.stringify(succeedWith(first as SentCall, []))}\n`;
			return new Response(
				new ReadableStream({
					start: (body) => body.enqueue(new TextEncoder().encode(line)),
					pull: (body) => body.error(new TypeError("network error")),
				}),
			);
		});

		const [palettes, favorites] = await Promise.allSettled([
			client.palettes.list(),
			client.favorites.list(),
		]);

		expect(palettes).toEqual({ status: "fulfilled", value: [] });
		expect(
			favorites.status === "rejected" && classifyApiError(favorites.reason),
		).toEqual({ kind: "network" });
	});

	it("each learn the session expired when the API turns the request away", async () => {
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
			expect(classifyApiError(error)).toEqual({ kind: "http", status: 401 });
			expect(getServerTraceId(error)).toBe(SERVER_TRACE_ID);
		}
	});
});
