import { describe, expect, test } from "vitest";
import { evaluateFeatureFlags } from "./service";

const config = {
	interestAlerts: {
		description: "off, with testers",
		enabled: false,
		enabledForUserIds: ["user_tester"],
	},
};

describe("feature flag rules", () => {
	test("turn a flag on for everyone when enabled", () => {
		const on = { interestAlerts: { description: "on", enabled: true } };
		expect(evaluateFeatureFlags("user_reader", on)).toEqual({
			interestAlerts: true,
		});
	});

	test("turn a disabled flag on only for listed users", () => {
		expect(evaluateFeatureFlags("user_tester", config)).toEqual({
			interestAlerts: true,
		});
		expect(evaluateFeatureFlags("user_reader", config)).toEqual({
			interestAlerts: false,
		});
	});
});
