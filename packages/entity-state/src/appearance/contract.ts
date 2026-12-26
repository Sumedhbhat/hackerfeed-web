import { ErrorReporter, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
	accountOutputSchema,
	paletteIdInputSchema,
	paletteInputSchema,
	paletteSchema,
	paletteUpdateInputSchema,
	preferencesUpdateInputSchema,
} from "./schemas";

export class PaletteNotFound extends Schema.TaggedError<PaletteNotFound>()(
	"PaletteNotFound",
	{ paletteId: Schema.String },
) {
	readonly [ErrorReporter.ignore] = true;
}

export class PaletteLimitReached extends Schema.TaggedError<PaletteLimitReached>()(
	"PaletteLimitReached",
	{ limit: Schema.Int },
) {
	readonly [ErrorReporter.ignore] = true;
}

export const appearanceRpcs = RpcGroup.make(
	Rpc.make("account.me", { success: accountOutputSchema }),
	Rpc.make("preferences.update", {
		payload: preferencesUpdateInputSchema,
		success: accountOutputSchema,
		error: PaletteNotFound,
	}),
	Rpc.make("palettes.list", {
		success: Schema.mutable(Schema.Array(paletteSchema)),
	}),
	Rpc.make("palettes.create", {
		payload: paletteInputSchema,
		success: paletteSchema,
		error: PaletteLimitReached,
	}),
	Rpc.make("palettes.update", {
		payload: paletteUpdateInputSchema,
		success: paletteSchema,
		error: PaletteNotFound,
	}),
	Rpc.make("palettes.delete", { payload: paletteIdInputSchema }),
);
