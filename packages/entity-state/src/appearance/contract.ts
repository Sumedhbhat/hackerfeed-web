import { ErrorReporter, Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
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
	procedure("palettes.list", {
		success: Schema.mutable(Schema.Array(paletteSchema)),
	}),
	procedure("palettes.create", {
		payload: paletteInputSchema,
		success: paletteSchema,
		error: PaletteLimitReached,
	}),
	procedure("palettes.update", {
		payload: paletteUpdateInputSchema,
		success: paletteSchema,
		error: PaletteNotFound,
	}),
	procedure("palettes.delete", { payload: paletteIdInputSchema }),
);
