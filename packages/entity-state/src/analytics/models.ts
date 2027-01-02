import { Schema } from "effect";

const isTimeZone = Schema.makeFilter((timeZone: string) => {
	try {
		createReadingDateFormatter(timeZone);
		return true;
	} catch {
		return "Invalid time zone";
	}
});

export const readingDaysInputSchema = Schema.Struct({
	timeZone: Schema.String.check(Schema.isBetweenLength(1, 100), isTimeZone),
});
export type ReadingDaysInput = typeof readingDaysInputSchema.Type;

const countSchema = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

export const readingDaySchema = Schema.Struct({
	date: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
	stories: countSchema,
	papers: countSchema,
});
export type ReadingDay = typeof readingDaySchema.Type;

/** Every day the reader opened a story or paper, oldest first. */
export const readingDaysOutputSchema = Schema.mutable(
	Schema.Array(readingDaySchema),
);

/** Formats a timestamp as YYYY-MM-DD on the reader's calendar. */
export function createReadingDateFormatter(timeZone: string) {
	return new Intl.DateTimeFormat("sv-SE", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format;
}
