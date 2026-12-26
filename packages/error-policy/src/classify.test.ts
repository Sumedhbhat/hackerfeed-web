import { describe, expect, it } from "vitest";
import { ApiError, classifyApiError } from "./classify";

describe("classifyApiError", () => {
	it("names a request that never reached the API", () => {
		expect(classifyApiError(new TypeError("Failed to fetch"))).toEqual({
			kind: "network",
		});
	});

	it("keeps what the API client worked out", () => {
		expect(
			classifyApiError(new ApiError({ kind: "api", tag: "PaperNotFound" })),
		).toEqual({ kind: "api", tag: "PaperNotFound" });
	});

	it("treats anything else as unexpected", () => {
		expect(classifyApiError(new Error("boom"))).toEqual({ kind: "unexpected" });
		expect(classifyApiError("boom")).toEqual({ kind: "unexpected" });
	});
});
