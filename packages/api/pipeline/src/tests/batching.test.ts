import { describe, expect } from "vitest";
import { INTEGRATION, test } from "./support/test";
import { SUNSET } from "./support/world";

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
		"are turned away together without a valid token",
		INTEGRATION,
		async ({ api }) => {
			const response = await api.request("/api/rpc/__batch__", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-orpc-batch": "buffered",
				},
				body: JSON.stringify([
					{
						url: "https://api.hackerfeed.test/api/rpc/account/me",
						method: "POST",
						headers: {},
						body: {},
					},
				]),
			});

			expect(response.status).toBe(401);
		},
	);
});
