export function deviceTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function zoneOffsetLabel(timeZone: string, at = new Date()): string {
	const part = new Intl.DateTimeFormat("en-US", {
		timeZone,
		timeZoneName: "shortOffset",
	})
		.formatToParts(at)
		.find(({ type }) => type === "timeZoneName");
	return part?.value ?? timeZone;
}

export function zoneLabel(timeZone: string, at = new Date()): string {
	return `${timeZone.replaceAll("_", " ")} (${zoneOffsetLabel(timeZone, at)})`;
}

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
