import { describe, expect, test } from "vitest";
import { getBearerToken } from "./token";

function requestWithHeaders(headers: HeadersInit) {
	return new Request("https://example.com/api/rpc", { headers });
}

describe("bearer token parsing", () => {
	test("reads a valid bearer token", () => {
		expect(
			getBearerToken(requestWithHeaders({ Authorization: "Bearer token-123" })),
		).toBe("token-123");
	});

	test.each([
		["no header", {}],
		["an empty token", { Authorization: "Bearer" }],
		["extra parts", { Authorization: "Bearer token-123 extra" }],
		["another scheme", { Authorization: "Basic token-123" }],
	])("finds no token with %s", (_, headers) => {
		expect(getBearerToken(requestWithHeaders(headers))).toBeNull();
	});
});
