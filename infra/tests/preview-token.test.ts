import { PERMISSION_GROUPS_BY_NAME } from "@alchemy.run/cloudflare/ApiToken";
import { expect, it } from "vitest";
import type { Account } from "../../.github/actions/preview-token/src/cloudflare.ts";
import {
	deleteExpiredPreviewTokens,
	mintPreviewToken,
	PERMISSION_GROUPS,
	PREVIEW_WORKER,
	revokePreviewToken,
} from "../../.github/actions/preview-token/src/preview-token.ts";
import { seal, unseal } from "../../.github/actions/preview-token/src/seal.ts";
import { stages } from "../src/stages.ts";

const NOW = new Date("2026-12-22T10:00:00.000Z");
const KEY = "ab".repeat(32);

type Request = {
	method: string;
	path: string;
	query: URLSearchParams;
	body?: unknown;
};

function fakeCloudflare(
	tokens: { id: string; name: string; expires_on?: string }[] = [],
	failDelete?: number,
	failList = false,
	created: Partial<{ id: string; value: string }> = {
		id: "new",
		value: "secret-value",
	},
) {
	const requests: Request[] = [];
	const reply = (status: number, result: unknown, resultInfo?: unknown) => {
		const success = status < 400;
		return new Response(
			JSON.stringify({
				success,
				result,
				errors: success ? [] : [{ code: 1, message: "nope" }],
				...(resultInfo ? { result_info: resultInfo } : {}),
			}),
			{ status },
		);
	};
	const cf: Account = {
		id: "acct",
		apiToken: "minter",
		fetch: async (input, init) => {
			const url = new URL(String(input));
			const path = url.pathname.replace("/client/v4/accounts/acct", "");
			const method = init?.method ?? "GET";
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			requests.push({ method, path, query: url.searchParams, body });
			if (path === "/workers/scripts")
				return reply(200, [
					{ id: "hackerfeed-web", tag: "prod-tag" },
					{ id: PREVIEW_WORKER, tag: "dev-tag" },
				]);
			if (path === "/tokens" && method === "GET") {
				if (failList) return reply(500, null);
				const size = Number(url.searchParams.get("per_page"));
				const page = Number(url.searchParams.get("page"));
				const result = tokens.slice((page - 1) * size, page * size);
				return reply(200, result, {
					page,
					per_page: size,
					count: result.length,
					total_count: tokens.length,
				});
			}
			if (path === "/tokens" && method === "POST") return reply(200, created);
			if (method === "DELETE")
				return failDelete ? reply(failDelete, null) : reply(200, {});
			return reply(404, null);
		},
	};
	return { cf, requests };
}

it("mints a five-minute token that can only upload the dev web Worker", async () => {
	const { cf, requests } = fakeCloudflare();
	const token = await mintPreviewToken(cf, 17, NOW);
	expect(token).toEqual({ id: "new", value: "secret-value" });
	const create = requests.find((r) => r.method === "POST");
	expect(create?.body).toEqual({
		name: "hackerfeed-preview-pr-17",
		expires_on: "2026-12-22T10:05:00Z",
		policies: [
			{
				effect: "allow",
				permission_groups: [
					{ id: PERMISSION_GROUPS["Individual Workers Editor"] },
				],
				resources: {
					"com.cloudflare.api.account.acct": {
						"com.cloudflare.edge.worker.script.dev-tag": "*",
					},
				},
			},
			{
				effect: "allow",
				permission_groups: [{ id: PERMISSION_GROUPS["Workers Scripts Read"] }],
				resources: { "com.cloudflare.api.account.acct": "*" },
			},
		],
	});
});

it("deletes expired preview tokens, and nothing else", async () => {
	const { cf, requests } = fakeCloudflare([
		{
			id: "old",
			name: "hackerfeed-preview-pr-3",
			expires_on: "2026-12-22T09:00:00Z",
		},
		{
			id: "live",
			name: "hackerfeed-preview-pr-4",
			expires_on: "2026-12-22T10:04:00Z",
		},
		{ id: "other", name: "deploy", expires_on: "2026-01-01T00:00:00Z" },
		{
			id: "manual",
			name: "hackerfeed-preview-manual",
			expires_on: "2026-01-01T00:00:00Z",
		},
		{ id: "forever", name: "hackerfeed-preview-pr-5" },
	]);
	await deleteExpiredPreviewTokens(cf, NOW);
	expect(
		requests.filter((r) => r.method === "DELETE").map((r) => r.path),
	).toEqual(["/tokens/old"]);
});

it("reads every page of tokens, expired ones included, 50 at a time", async () => {
	const tokens = Array.from({ length: 120 }, (_, n) => ({
		id: `t${n}`,
		name: `hackerfeed-preview-pr-${n}`,
		expires_on: "2026-12-22T09:00:00Z",
	}));
	const { cf, requests } = fakeCloudflare(tokens);
	await deleteExpiredPreviewTokens(cf, NOW);
	const lists = requests.filter(
		(r) => r.path === "/tokens" && r.method === "GET",
	);
	expect(lists.map((r) => r.query.get("page"))).toEqual(["1", "2", "3", "4"]);
	for (const r of lists) {
		expect(r.query.get("per_page")).toBe("50");
		expect(r.query.get("include_expired")).toBe("true");
	}
	expect(requests.filter((r) => r.method === "DELETE")).toHaveLength(120);
});

it("tries every expired token even when one can't be deleted", async () => {
	const { cf, requests } = fakeCloudflare(
		[
			{
				id: "a",
				name: "hackerfeed-preview-pr-1",
				expires_on: "2026-12-22T09:00:00Z",
			},
			{
				id: "b",
				name: "hackerfeed-preview-pr-2",
				expires_on: "2026-12-22T09:00:00Z",
			},
		],
		403,
	);
	await expect(deleteExpiredPreviewTokens(cf, NOW)).rejects.toThrow(
		"Could not delete a, b",
	);
	expect(requests.filter((r) => r.method === "DELETE")).toHaveLength(2);
});

it("mints without listing or deleting other tokens", async () => {
	const { cf, requests } = fakeCloudflare([], undefined, true);
	await mintPreviewToken(cf, 17, NOW);
	expect(
		requests.filter((r) => r.path === "/tokens" && r.method !== "POST"),
	).toEqual([]);
	expect(requests.filter((r) => r.method === "DELETE")).toEqual([]);
});

it("deletes a token that came back without a value", async () => {
	const { cf, requests } = fakeCloudflare([], undefined, false, { id: "bare" });
	await expect(mintPreviewToken(cf, 17, NOW)).rejects.toThrow("no token value");
	expect(
		requests.filter((r) => r.method === "DELETE").map((r) => r.path),
	).toEqual(["/tokens/bare"]);
});

it("fails on a reply without a token id", async () => {
	const { cf } = fakeCloudflare([], undefined, false, {
		value: "secret-value",
	});
	await expect(mintPreviewToken(cf, 17, NOW)).rejects.toThrow("no token id");
});

it("treats an already deleted token as revoked, and fails on other errors", async () => {
	await expect(
		revokePreviewToken(fakeCloudflare([], 404).cf, "gone"),
	).resolves.toBeUndefined();
	await expect(
		revokePreviewToken(fakeCloudflare([], 403).cf, "x"),
	).rejects.toThrow("DELETE /tokens/x: 1 nope");
});

it("seals the token so only the key opens it", () => {
	const sealed = seal("secret-value", KEY);
	expect(sealed).not.toContain("secret-value");
	expect(unseal(sealed, KEY)).toBe("secret-value");
	expect(() => unseal(sealed, "cd".repeat(32))).toThrow();
});

it("names the same Worker and permission groups as the rest of infra", () => {
	expect(PREVIEW_WORKER).toBe(stages.dev.workers.web);
	for (const [name, id] of Object.entries(PERMISSION_GROUPS)) {
		expect(
			PERMISSION_GROUPS_BY_NAME[name as keyof typeof PERMISSION_GROUPS].id,
		).toBe(id);
	}
});
