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

function offsetAt(instant: number, timeZone: string): number {
	const wholeSecond = Math.floor(instant / 1000) * 1000;
	return wallClockAsUtc(wallClockAt(wholeSecond, timeZone)) - wholeSecond;
}

export function localDateAt(instant: Date, timeZone: string): string {
	const { year, month, day } = wallClockAt(instant.getTime(), timeZone);
	return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
	return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS)
		.toISOString()
		.slice(0, 10);
}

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
	lastDigestDate?: string | null;
};

export type DigestOccurrence = {
	at: Date;
	localDate: string;
};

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
