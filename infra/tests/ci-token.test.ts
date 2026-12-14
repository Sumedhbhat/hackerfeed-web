import { describe, expect, it } from "vitest";
import { rotation } from "../src/cloudflare/ci-token.ts";

const day = 86_400_000;

describe("rotation", () => {
	it("keeps one token for the whole 30-day period", () => {
		const { period } = rotation(new Date("2026-12-14T10:00:00Z"));
		const start = period * 30 * day;
		expect(rotation(new Date(start)).period).toBe(period);
		expect(rotation(new Date(start + 30 * day - 1)).period).toBe(period);
		expect(rotation(new Date(start + 30 * day)).period).toBe(period + 1);
	});

	it("expires a token 90 days after its period starts", () => {
		const { period, expiresOn } = rotation(new Date("2026-12-14T10:00:00Z"));
		expect(Date.parse(expiresOn) - period * 30 * day).toBe(90 * day);
	});

	it("leaves 60 days between a token's scheduled replacement and its expiry", () => {
		const now = new Date("2026-12-14T10:00:00Z");
		const { period, expiresOn } = rotation(now);
		const replacedAt = (period + 1) * 30 * day;
		expect(Date.parse(expiresOn) - replacedAt).toBe(60 * day);
	});
});
