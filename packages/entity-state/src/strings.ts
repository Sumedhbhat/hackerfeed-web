import { Schema, SchemaTransformation } from "effect";

export const trimmed = <S extends Schema.Codec<string, string>>(schema: S) =>
	Schema.String.pipe(Schema.decodeTo(schema, SchemaTransformation.trim()));

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z$/;

/** `Date` moves February 30 and 24:00 on to a later day. */
const isRealDate = (value: string) => {
	const date = new Date(value);
	return (
		!Number.isNaN(date.getTime()) &&
		date.toISOString().slice(0, 10) === value.slice(0, 10)
	);
};

export const isoDateTime = Schema.String.check(
	Schema.makeFilter(
		(value) =>
			(ISO_DATE_TIME.test(value) && isRealDate(value)) ||
			"Expected an ISO date-time",
	),
);
