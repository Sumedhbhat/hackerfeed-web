const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string) {
	let formatter = formatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-US", {
			timeZone,
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
		formatters.set(timeZone, formatter);
	}
	return formatter;
}

type WallClock = {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	second: number;
};

function wallClockAt(instant: number, timeZone: string): WallClock {
	const parts = Object.fromEntries(
		formatterFor(timeZone)
			.formatToParts(instant)
			.filter(({ type }) => type !== "literal")
			.map(({ type, value }) => [type, Number(value)]),
	);
	return parts as WallClock;
}

function wallClockAsUtc(clock: WallClock): number {
	return Date.UTC(
		clock.year,
		clock.month - 1,
		clock.day,
		clock.hour,
		clock.minute,
		clock.second,
	);
}

/** The zone's offset from UTC at that instant, in ms (east is positive). */
function offsetAt(instant: number, timeZone: string): number {
	const wholeSecond = Math.floor(instant / 1000) * 1000;
	return wallClockAsUtc(wallClockAt(wholeSecond, timeZone)) - wholeSecond;
}

/** `YYYY-MM-DD`: the calendar date in that zone at that instant. */
export function localDateAt(instant: Date, timeZone: string): string {
	const { year, month, day } = wallClockAt(instant.getTime(), timeZone);
	return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
	return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS)
		.toISOString()
		.slice(0, 10);
}

/**
 * The UTC instant when the clocks in `timeZone` read `time` on `date`.
 *
 * Daylight saving makes two cases ambiguous; both resolve the way calendar
 * apps (and Temporal's "compatible" option) do:
 * - a time skipped when clocks go forward (02:30 in New York in March)
 *   moves forward by the gap, to 03:30;
 * - a time that happens twice when clocks go back (01:30 in November)
 *   is the first of the two.
 */
export function zonedTimeToUtc(
	date: string,
	time: string,
	timeZone: string,
): Date {
	const wall = Date.parse(`${date}T${time}:00.000Z`);
	if (Number.isNaN(wall)) throw new RangeError(`Invalid ${date} ${time}`);

	const offsetBefore = offsetAt(wall - DAY_MS, timeZone);
	const offsetAfter = offsetAt(wall + DAY_MS, timeZone);
	const matches = [wall - offsetBefore, wall - offsetAfter].filter(
		(instant) => instant + offsetAt(instant, timeZone) === wall,
	);
	if (matches.length > 0) return new Date(Math.min(...matches));
	return new Date(wall - offsetBefore);
}

export type DigestSchedule = {
	digestTime: string;
	timeZone: string;
	/** The local date of the last digest sent; the next one is on a later day. */
	lastDigestDate?: string | null;
};

export type DigestOccurrence = {
	at: Date;
	/** The reader's calendar date for this digest, `YYYY-MM-DD`. */
	localDate: string;
};

/** The first digest strictly after `after`, on a local day after the last one sent. */
export function nextDigestOccurrence(
	after: Date,
	{ digestTime, timeZone, lastDigestDate }: DigestSchedule,
): DigestOccurrence {
	const today = localDateAt(after, timeZone);
	for (let offset = -1; offset <= 3; offset++) {
		const localDate = addDays(today, offset);
		if (lastDigestDate && localDate <= lastDigestDate) continue;
		const at = zonedTimeToUtc(localDate, digestTime, timeZone);
		if (at.getTime() > after.getTime()) return { at, localDate };
	}
	throw new Error(`No digest time found after ${after.toISOString()}`);
}
