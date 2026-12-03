import { describe, expect, vi } from "vitest";
import { INTEGRATION, test } from "./support/test";
import { SUNSET } from "./support/world";

const TRACE_ID = "0123456789abcdef0123456789abcdef";

vi.mock("@hackerfeed/runtime/logger", async (importOriginal) => ({
	...(await importOriginal<typeof import("@hackerfeed/runtime/logger")>()),
	getTraceId: () => TRACE_ID,
}));

type BatchItem = {
	index: number;
	status?: number;
	headers?: Record<string, string>;
	body: { json: unknown };
};

function rpcItem(path: string, input: unknown, headers = {}) {
	return {
		url: `https://api.hackerfeed.test/api/rpc/${path}`,
		method: "POST",
		headers: { "content-type": "application/json", ...headers },
		body: { json: input },
	};
}

describe("calls sent together in one request", () => {
	test(
		"each get their own answer",
		INTEGRATION,
		async ({ api, world: { alice } }) => {
			const batch = { requests: [] as Request[] };
			const client = api.as(alice.workosUserId, { batch });

			const [account, favorites, missing] = await Promise.allSettled([
				client.account.me(),
				client.favorites.list(),
				client.palettes.update({ id: crypto.randomUUID(), ...SUNSET }),
			]);

			expect(batch.requests).toHaveLength(1);
			expect(account).toMatchObject({
				status: "fulfilled",
				value: { preferences: { mode: "dark" } },
			});
			expect(favorites).toMatchObject({ status: "fulfilled" });
			expect(
				favorites.status === "fulfilled" &&
					favorites.value.map((story) => story.id).sort(),
			).toEqual([...alice.savedStories].sort());
			expect(missing).toMatchObject({
				status: "rejected",
				reason: { code: "NOT_FOUND" },
			});
		},
	);

	test(
		"run as the request's reader and carry its trace ID, failed or not",
		INTEGRATION,
		async ({ api, workos, world: { alice, bob } }) => {
			const response = await api.request("/api/rpc/__batch__", {
				method: "POST",
				token: await workos.accessToken(alice.workosUserId),
				headers: {
					"content-type": "application/json",
					"x-orpc-batch": "buffered",
				},
				body: JSON.stringify([
					rpcItem("account/me", undefined, {
						authorization: `Bearer ${await workos.accessToken(bob.workosUserId)}`,
					}),
					rpcItem("palettes/update", { id: crypto.randomUUID(), ...SUNSET }),
				]),
			});
			const items = (await response.json()) as BatchItem[];
			const byIndex = (index: number) =>
				items.find((item) => item.index === index);

			expect(byIndex(0)?.body.json).toMatchObject({
				preferences: { mode: "dark" },
			});
			expect(byIndex(1)).toMatchObject({
				status: 404,
				body: { json: { code: "NOT_FOUND" } },
			});
			for (const item of items)
				expect(item.headers?.["x-sentry-trace-id"]).toBe(TRACE_ID);
		},
	);

	test(
		"are turned away together without a valid token",
		INTEGRATION,
		async ({ api }) => {
			const response = await api.request("/api/rpc/__batch__", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-orpc-batch": "buffered",
				},
				body: JSON.stringify([rpcItem("account/me", undefined)]),
			});

			expect(response.status).toBe(401);
		},
	);
});
