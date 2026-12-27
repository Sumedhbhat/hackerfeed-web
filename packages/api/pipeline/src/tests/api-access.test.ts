import { createSigningKey } from "@hackerfeed/api-auth/testing";
import { layerD1 } from "@hackerfeed/api-database/client";
import { contract } from "@hackerfeed/entity-state/contract";
import { appUsers } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { createHandler } from "./support/api";
import { INTEGRATION, test } from "./support/test";

const PATHS = ["/api/rpc/", "/api/feature-flags", "/x"];

describe("signed-out requests", () => {
	test(
		"with no token or a malformed header get 401 before routing",
		INTEGRATION,
		async ({ api }) => {
			for (const headers of [
				{},
				{ Authorization: "Basic abc" },
			] as HeadersInit[])
				for (const path of PATHS) {
					const response = await api.request(path, { headers });
					expect(response.status).toBe(401);
					expect(response.headers.get("WWW-Authenticate")).toBe(
						'Bearer realm="HackerFeed"',
					);
				}
		},
	);

	test(
		"with an expired token get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader", {
				expiresAt: "-1s",
			});

			for (const path of PATHS)
				expect((await api.request(path, { token })).status).toBe(401);
		},
	);

	test(
		"with a token that never expires get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader", {
				expiresAt: null,
			});

			for (const path of PATHS)
				expect((await api.request(path, { token })).status).toBe(401);
		},
	);

	test(
		"with a token WorkOS didn't sign get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader", {
				signedWith: await createSigningKey(),
			});

			for (const path of PATHS)
				expect((await api.request(path, { token })).status).toBe(401);
		},
	);

	test(
		"with a token from another issuer get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader", {
				issuedBy: "https://api.workos.com/user_management/client_other",
			});

			for (const path of PATHS)
				expect((await api.request(path, { token })).status).toBe(401);
		},
	);

	test(
		"with a token issued to another application get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader", {
				issuedTo: "client_other",
			});

			for (const path of PATHS)
				expect((await api.request(path, { token })).status).toBe(401);
		},
	);

	test(
		"with a token that names no user get 401",
		INTEGRATION,
		async ({ api, workos }) => {
			for (const subject of ["", " ", 123, null]) {
				const token = await workos.accessToken("user_reader", { subject });

				for (const path of PATHS)
					expect((await api.request(path, { token })).status).toBe(401);
			}
		},
	);
});

describe("every procedure", () => {
	test(
		"is turned away without a valid token, and nothing is written",
		INTEGRATION,
		async ({ api, database }) => {
			const calls = [...contract.requests.keys()].map((tag, id) => ({
				_tag: "Request",
				id: String(id),
				tag,
				payload: null,
				headers: [],
			}));
			for (const body of [...calls, calls]) {
				const response = await api.request("/api/rpc/", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(body),
				});
				expect(response.status).toBe(401);
			}
			expect(await database.$count(appUsers)).toBe(0);
		},
	);
});

describe("signed-in requests", () => {
	test(
		"are routed when the environment's issuer names a different client",
		INTEGRATION,
		async ({ database, workos }) => {
			const issuer =
				"https://api.workos.com/user_management/client_environment";
			const handle = createHandler({
				workos: {
					apiHostname: workos.apiHostname,
					clientId: workos.clientId,
					issuer,
				},
				database: layerD1(database.$client),
			});
			const token = await workos.accessToken("user_reader", {
				issuedBy: issuer,
			});

			const response = await handle(
				new Request("https://api.hackerfeed.test/api/feature-flags", {
					headers: { Authorization: `Bearer ${token}` },
				}),
			);

			expect(response.status).toBe(200);
		},
	);

	test(
		"with a valid WorkOS token are routed",
		INTEGRATION,
		async ({ api, workos }) => {
			const token = await workos.accessToken("user_reader");

			expect((await api.request("/api/feature-flags", { token })).status).toBe(
				200,
			);
			expect(await api.as("user_reader").settings.get()).toMatchObject({
				saved: false,
			});
		},
	);

	test("to an unknown path get 404", INTEGRATION, async ({ api, workos }) => {
		const response = await api.request("/x", {
			token: await workos.accessToken("user_reader"),
		});

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: "Not Found" });
	});
});
