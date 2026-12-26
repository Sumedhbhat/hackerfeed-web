import { Schema, SchemaTransformation } from "effect";

export const trimmed = <S extends Schema.Codec<string, string>>(schema: S) =>
	Schema.String.pipe(Schema.decodeTo(schema, SchemaTransformation.trim()));

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z$/;

export const isoDateTime = Schema.String.check(
	Schema.makeFilter(
		(value) =>
			(ISO_DATE_TIME.test(value) && !Number.isNaN(Date.parse(value))) ||
			"Expected an ISO date-time",
	),
);
