import { Schema, SchemaTransformation } from "effect";

export const trimmed = <S extends Schema.Codec<string, string>>(schema: S) =>
	Schema.String.pipe(Schema.decodeTo(schema, SchemaTransformation.trim()));
