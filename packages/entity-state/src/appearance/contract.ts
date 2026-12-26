import { ErrorReporter, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
	paletteIdInputSchema,
	paletteInputSchema,
	paletteSchema,
	paletteUpdateInputSchema,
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

export const palettesRpcs = RpcGroup.make(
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
