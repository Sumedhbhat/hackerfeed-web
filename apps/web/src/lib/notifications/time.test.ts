import { describe, expect, test } from "vitest";
import { formatInZone, zoneLabel, zoneOffsetLabel } from "./time";

describe("showing a UTC time to the reader", () => {
	test("uses the reader's zone and names it", () => {
		expect(
			formatInZone("2026-12-14T02:30:00.000Z", "Asia/Kolkata", "en-GB"),
		).toBe("Mon 14 Dec, 08:00 GMT+5:30");
		expect(
			formatInZone("2026-12-14T13:00:00.000Z", "America/New_York", "en-US"),
		).toBe("Mon, Dec 14, 8:00 AM EST");
	});

	test("shows the local date, not UTC's, across midnight", () => {
		expect(
			formatInZone("2026-12-13T23:30:00.000Z", "Pacific/Auckland", "en-GB"),
		).toMatch(/^Mon 14 Dec, 12:30 GMT\+13$/);
	});
});

describe("labelling a time zone", () => {
	test("gives its offset at that moment, so it follows daylight saving", () => {
		const winter = new Date("2026-01-15T12:00:00Z");
		const summer = new Date("2026-07-15T12:00:00Z");

		expect(zoneOffsetLabel("Europe/London", winter)).toMatch(/^GMT(\+0)?$/);
		expect(zoneOffsetLabel("Europe/London", summer)).toBe("GMT+1");
		expect(zoneLabel("America/New_York", winter)).toBe(
			"America/New York (GMT-5)",
		);
		expect(zoneLabel("America/New_York", summer)).toBe(
			"America/New York (GMT-4)",
		);
	});
});
