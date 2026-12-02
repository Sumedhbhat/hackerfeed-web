import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { featureFlagNames } from "@hackerfeed/entity-state/feature-flags";
import { describe, expect } from "vitest";
import { createHttpApi } from "../http";
import { INTEGRATION, test } from "./support/test";

describe("featureFlags.get", () => {
	test(
		"returns an on/off value for every declared flag",
		INTEGRATION,
		async ({ api }) => {
			const flags = await api.as("user_reader").featureFlags.get();

			expect(Object.keys(flags).sort()).toEqual([...featureFlagNames].sort());
			expect(Object.values(flags).every((on) => typeof on === "boolean")).toBe(
				true,
			);
		},
	);
});

describe("GET /api/feature-flags, kept for tabs opened before featureFlags.get", () => {
	test(
		"returns the same flags, uncached",
		INTEGRATION,
		async ({ api, workos }) => {
			const response = await api.request("/api/feature-flags", {
				token: await workos.accessToken("user_reader"),
			});

			expect(response.status).toBe(200);
			expect(response.headers.get("Cache-Control")).toBe("no-store");
			expect(await response.json()).toEqual({
				flags: await api.as("user_reader").featureFlags.get(),
			});
		},
	);

	test(
		"answers without reaching the database",
		INTEGRATION,
		async ({ workos }) => {
			const unavailable = new Proxy({} as DatabaseContext, {
				get() {
					throw new Error("D1 is unavailable");
				},
			});
			const handle = createHttpApi({
				workos: { apiHostname: workos.apiHostname, clientId: workos.clientId },
				database: unavailable,
			});

			const response = await handle(
				new Request("https://api.hackerfeed.test/api/feature-flags", {
					headers: {
						Authorization: `Bearer ${await workos.accessToken("user_reader")}`,
					},
				}),
			);

			expect(response.status).toBe(200);
		},
	);

	test("is only for signed-in readers", INTEGRATION, async ({ api }) => {
		expect((await api.request("/api/feature-flags")).status).toBe(401);
	});
});
