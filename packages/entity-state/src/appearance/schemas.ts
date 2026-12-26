import { Schema, SchemaTransformation } from "effect";
import { CHAT_PROVIDER_IDS } from "../chat-providers/models";
import { trimmed } from "../strings";
import { PALETTE_BASE_ROLES, THEME_MODES } from "./models";

const chatProviderSchema = Schema.Literals(CHAT_PROVIDER_IDS);

/** Only `#RRGGBB`: palette colours end up in CSS, so no other CSS text is accepted. */
export const hexColorSchema = Schema.String.check(
	Schema.isPattern(/^#[0-9a-fA-F]{6}$/, {
		message: "Use a colour like #1E6B52",
	}),
).pipe(Schema.decode(SchemaTransformation.toUpperCase()));

export const paletteColorsSchema = Schema.Struct({
	baseRole: Schema.Literals(PALETTE_BASE_ROLES),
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

export const accountOutputSchema = Schema.Struct({
	preferences: Schema.Struct({
		mode: Schema.Literals(THEME_MODES),
		palette: paletteSchema,
		chatProvider: chatProviderSchema,
		/** False until the reader first chooses something; the defaults are not stored. */
		saved: Schema.Boolean,
	}),
});

export const preferencesUpdateInputSchema = Schema.Struct({
	mode: Schema.optional(Schema.Literals(THEME_MODES)),
	paletteId: Schema.optional(
		Schema.String.check(Schema.isBetweenLength(1, 64)),
	),
	chatProvider: Schema.optional(chatProviderSchema),
});
