import { Schema, SchemaTransformation } from "effect";
import { trimmed } from "../strings";
import { paletteBaseRoles } from "./models";

/** Only `#RRGGBB`: palette colours end up in CSS, so no other CSS text is accepted. */
export const hexColorSchema = Schema.String.check(
	Schema.isPattern(/^#[0-9a-fA-F]{6}$/, {
		message: "Use a colour like #1E6B52",
	}),
).pipe(Schema.decode(SchemaTransformation.toUpperCase()));

export const paletteColorsSchema = Schema.Struct({
	baseRole: Schema.Literals(paletteBaseRoles),
	baseColor: hexColorSchema,
	accentColor: hexColorSchema,
});

export const paletteInputSchema = Schema.Struct({
	...paletteColorsSchema.fields,
	name: trimmed(Schema.String.check(Schema.isBetweenLength(1, 40))),
});

export const paletteIdInputSchema = Schema.Struct({
	id: Schema.String.check(Schema.isUUID()),
});

export const paletteUpdateInputSchema = Schema.Struct({
	...paletteInputSchema.fields,
	...paletteIdInputSchema.fields,
});

export const paletteSchema = Schema.Struct({
	...paletteColorsSchema.fields,
	id: Schema.String,
	name: Schema.String,
	builtIn: Schema.Boolean,
});
