import { ORPCError } from "@orpc/client";
import { describe, expect, it } from "vitest";
import { classifyApiError } from "./classify";

describe("classifyApiError", () => {
	it("names a request that never reached the API", () => {
		expect(classifyApiError(new TypeError("Failed to fetch"))).toEqual({
			kind: "network",
		});
	});

	it("names oRPC's common codes", () => {
		expect(classifyApiError(new ORPCError("NOT_FOUND"))).toEqual({
			kind: "known",
			code: "NOT_FOUND",
			status: 404,
		});
	});

	it("keeps a code that isn't a common one apart", () => {
		expect(
			classifyApiError(new ORPCError("PALETTE_LIMIT", { status: 400 })),
		).toEqual({ kind: "unknown", code: "PALETTE_LIMIT", status: 400 });
	});

	it("treats anything else as unexpected", () => {
		expect(classifyApiError(new Error("boom"))).toEqual({ kind: "unexpected" });
		expect(classifyApiError("boom")).toEqual({ kind: "unexpected" });
	});
});
