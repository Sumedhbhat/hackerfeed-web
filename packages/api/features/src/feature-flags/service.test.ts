import { describe, expect, test } from "vitest";
import { evaluateFeatureFlags } from "./service";

const config = {
	example: {
		description: "off, with testers",
		enabled: false,
		enabledForUserIds: ["user_tester"],
	},
};

describe("feature flag rules", () => {
	test("turn a flag on for everyone when enabled", () => {
		const on = { example: { description: "on", enabled: true } };
		expect(evaluateFeatureFlags("user_reader", on)).toEqual({ example: true });
	});

	test("turn a disabled flag on only for listed users", () => {
		expect(evaluateFeatureFlags("user_tester", config)).toEqual({
			example: true,
		});
		expect(evaluateFeatureFlags("user_reader", config)).toEqual({
			example: false,
		});
	});
});
