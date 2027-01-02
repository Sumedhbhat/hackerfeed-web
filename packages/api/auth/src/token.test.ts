import { describe, expect, test } from "vitest";
import { getBearerToken } from "./token";

describe("bearer token parsing", () => {
	test("reads a valid bearer token", () => {
		expect(getBearerToken("Bearer token-123")).toBe("token-123");
	});

	test.each([
		["no header", undefined],
		["an empty token", "Bearer"],
		["extra parts", "Bearer token-123 extra"],
		["another scheme", "Basic token-123"],
	])("finds no token with %s", (_, authorization) => {
		expect(getBearerToken(authorization)).toBeNull();
	});
});
