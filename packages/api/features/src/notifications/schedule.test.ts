import { describe, expect, test } from "vitest";
import { localDateAt, nextDigestOccurrence, zonedTimeToUtc } from "./schedule";

const utc = (iso: string) => new Date(iso);

function wallClock(instant: Date, timeZone: string) {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	})
		.format(instant)
		.replace(",", "");
}

describe("a local time on a date, in UTC", () => {
	test.for([
		["UTC", "2026-12-13", "08:00", "2026-12-13T08:00:00.000Z"],
		["Asia/Kolkata", "2026-12-13", "08:00", "2026-12-13T02:30:00.000Z"],
		["Asia/Kathmandu", "2026-12-13", "08:00", "2026-12-13T02:15:00.000Z"],
		["America/New_York", "2026-01-15", "08:00", "2026-01-15T13:00:00.000Z"],
		["America/New_York", "2026-07-15", "08:00", "2026-07-15T12:00:00.000Z"],
		["Australia/Sydney", "2026-01-15", "08:00", "2026-01-14T21:00:00.000Z"],
		["Australia/Sydney", "2026-07-15", "08:00", "2026-07-14T22:00:00.000Z"],
		["Pacific/Kiritimati", "2026-12-13", "08:00", "2026-12-12T18:00:00.000Z"],
		["Pacific/Pago_Pago", "2026-12-13", "08:00", "2026-12-13T19:00:00.000Z"],
	])("%s %s %s is %s", ([zone, date, time, expected]) => {
		expect(zonedTimeToUtc(date, time, zone).toISOString()).toBe(expected);
	});

	test("a time skipped when clocks go forward moves on by the gap", () => {
		// New York skips 02:00–03:00 on 8 March 2026.
		const at = zonedTimeToUtc("2026-03-08", "02:30", "America/New_York");
		expect(at.toISOString()).toBe("2026-03-08T07:30:00.000Z");
		expect(wallClock(at, "America/New_York")).toBe("2026-03-08 03:30");
	});

	test("a time skipped by a half-hour shift moves on by half an hour", () => {
		// Lord Howe Island skips 02:00–02:30 on 4 October 2026.
		const at = zonedTimeToUtc("2026-10-04", "02:15", "Australia/Lord_Howe");
		expect(wallClock(at, "Australia/Lord_Howe")).toBe("2026-10-04 02:45");
	});

	test("a time that happens twice when clocks go back is the first one", () => {
		// New York runs 01:00–02:00 twice on 1 November 2026, first in EDT.
		expect(
			zonedTimeToUtc("2026-11-01", "01:30", "America/New_York").toISOString(),
		).toBe("2026-11-01T05:30:00.000Z");
		// London runs 01:00–02:00 twice on 25 October 2026, first in BST.
		expect(
			zonedTimeToUtc("2026-10-25", "01:30", "Europe/London").toISOString(),
		).toBe("2026-10-25T00:30:00.000Z");
	});

	test("times either side of a change keep their own offset", () => {
		expect(
			zonedTimeToUtc("2026-03-08", "01:59", "America/New_York").toISOString(),
		).toBe("2026-03-08T06:59:00.000Z");
		expect(
			zonedTimeToUtc("2026-03-08", "03:00", "America/New_York").toISOString(),
		).toBe("2026-03-08T07:00:00.000Z");
	});
});

describe("the local date at an instant", () => {
	test("follows the zone's midnight, not UTC's", () => {
		expect(localDateAt(utc("2026-12-12T18:29:59Z"), "Asia/Kolkata")).toBe(
			"2026-12-12",
		);
		expect(localDateAt(utc("2026-12-12T18:30:00Z"), "Asia/Kolkata")).toBe(
			"2026-12-13",
		);
		expect(localDateAt(utc("2026-12-13T04:00:00Z"), "America/New_York")).toBe(
			"2026-12-12",
		);
	});
});

describe("the next daily digest", () => {
	const london = { digestTime: "08:00", timeZone: "Europe/London" };

	test("is later today when today's time is still ahead", () => {
		expect(nextDigestOccurrence(utc("2026-12-13T07:59:00Z"), london)).toEqual({
			at: utc("2026-12-13T08:00:00Z"),
			localDate: "2026-12-13",
		});
	});

	test("is tomorrow once today's has passed, or is happening now", () => {
		for (const now of ["2026-12-13T08:00:00Z", "2026-12-13T08:01:00Z"]) {
			expect(nextDigestOccurrence(utc(now), london)).toEqual({
				at: utc("2026-12-14T08:00:00Z"),
				localDate: "2026-12-14",
			});
		}
	});

	test("is tomorrow when today's digest was already sent", () => {
		expect(
			nextDigestOccurrence(utc("2026-12-13T06:00:00Z"), {
				...london,
				lastDigestDate: "2026-12-13",
			}).localDate,
		).toBe("2026-12-14");
	});

	test("uses the reader's date, not UTC's, near midnight", () => {
		// 23:00 UTC on the 13th is already 04:30 on the 14th in India.
		expect(
			nextDigestOccurrence(utc("2026-12-13T23:00:00Z"), {
				digestTime: "08:00",
				timeZone: "Asia/Kolkata",
			}),
		).toEqual({ at: utc("2026-12-14T02:30:00Z"), localDate: "2026-12-14" });
	});

	test("stays at 08:00 local when clocks go forward", () => {
		const newYork = { digestTime: "08:00", timeZone: "America/New_York" };
		const saturday = nextDigestOccurrence(utc("2026-03-07T00:00:00Z"), newYork);
		const sunday = nextDigestOccurrence(saturday.at, newYork);

		expect(saturday.at.toISOString()).toBe("2026-03-07T13:00:00.000Z");
		expect(sunday.at.toISOString()).toBe("2026-03-08T12:00:00.000Z");
		expect(sunday.at.getTime() - saturday.at.getTime()).toBe(23 * 3_600_000);
	});

	test("stays at 08:00 local when clocks go back", () => {
		const newYork = { digestTime: "08:00", timeZone: "America/New_York" };
		const saturday = nextDigestOccurrence(utc("2026-10-31T00:00:00Z"), newYork);
		const sunday = nextDigestOccurrence(saturday.at, newYork);

		expect(saturday.at.toISOString()).toBe("2026-10-31T12:00:00.000Z");
		expect(sunday.at.toISOString()).toBe("2026-11-01T13:00:00.000Z");
		expect(sunday.at.getTime() - saturday.at.getTime()).toBe(25 * 3_600_000);
	});

	test("is sent once, not twice, on the night 01:30 happens twice", () => {
		const newYork = { digestTime: "01:30", timeZone: "America/New_York" };
		const first = nextDigestOccurrence(utc("2026-11-01T00:00:00Z"), newYork);
		const next = nextDigestOccurrence(first.at, {
			...newYork,
			lastDigestDate: first.localDate,
		});

		expect(first.at.toISOString()).toBe("2026-11-01T05:30:00.000Z");
		expect(next).toEqual({
			at: utc("2026-11-02T06:30:00Z"),
			localDate: "2026-11-02",
		});
	});

	test("is still sent on the night 02:30 doesn't exist", () => {
		expect(
			nextDigestOccurrence(utc("2026-03-08T00:00:00Z"), {
				digestTime: "02:30",
				timeZone: "America/New_York",
			}),
		).toEqual({ at: utc("2026-03-08T07:30:00Z"), localDate: "2026-03-08" });
	});

	describe.for([
		"America/New_York",
		"Europe/London",
		"Australia/Sydney",
		"Australia/Lord_Howe",
		"Asia/Kolkata",
		"Pacific/Chatham",
	])("for a whole year in %s", (timeZone) => {
		test.for(["00:30", "01:30", "02:30", "08:00", "23:30"])(
			"at %s, comes exactly once each local day",
			(digestTime) => {
				const dates: string[] = [];
				let after = utc("2026-01-01T12:00:00Z");
				let lastDigestDate: string | null = null;
				for (let day = 0; day < 365; day++) {
					const next = nextDigestOccurrence(after, {
						digestTime,
						timeZone,
						lastDigestDate,
					});
					expect(next.at.getTime()).toBeGreaterThan(after.getTime());
					expect(localDateAt(next.at, timeZone)).toBe(next.localDate);
					dates.push(next.localDate);
					after = next.at;
					lastDigestDate = next.localDate;
				}

				const start = Date.parse(`${dates[0]}T00:00:00Z`);
				expect(dates).toEqual(
					dates.map((_, index) =>
						new Date(start + index * 86_400_000).toISOString().slice(0, 10),
					),
				);
			},
		);
	});
});
