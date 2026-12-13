/** The IANA time zone this device is set to, e.g. `Europe/London`. */
export function deviceTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** The zone's offset at that moment, e.g. `GMT+5:30`, so a label stays right across daylight saving. */
export function zoneOffsetLabel(timeZone: string, at = new Date()): string {
	const part = new Intl.DateTimeFormat("en-US", {
		timeZone,
		timeZoneName: "shortOffset",
	})
		.formatToParts(at)
		.find(({ type }) => type === "timeZoneName");
	return part?.value ?? timeZone;
}

/** `Asia/Kolkata (GMT+5:30)`. */
export function zoneLabel(timeZone: string, at = new Date()): string {
	return `${timeZone.replaceAll("_", " ")} (${zoneOffsetLabel(timeZone, at)})`;
}

/** A UTC instant as the clocks in `timeZone` show it, with that zone named: `Mon 14 Dec, 08:00 GMT+5:30`. */
export function formatInZone(
	iso: string,
	timeZone: string,
	locale?: string,
): string {
	return new Intl.DateTimeFormat(locale, {
		timeZone,
		weekday: "short",
		day: "numeric",
		month: "short",
		hour: "numeric",
		minute: "2-digit",
		timeZoneName: "short",
	}).format(new Date(iso));
}
