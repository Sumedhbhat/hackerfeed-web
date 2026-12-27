import { ErrorReporter, Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { PaletteNotFound } from "../appearance/contract";
import { procedure } from "../errors";
import { settingsSchema, settingsUpdateInputSchema } from "./models";

export class TimeZoneRequired extends Schema.TaggedError<TimeZoneRequired>()(
	"TimeZoneRequired",
	{},
) {
	readonly [ErrorReporter.ignore] = true;
}

export const settingsRpcs = RpcGroup.make(
	procedure("settings.get", { success: settingsSchema }),
	procedure("settings.update", {
		payload: settingsUpdateInputSchema,
		success: settingsSchema,
		error: Schema.Union([PaletteNotFound, TimeZoneRequired]),
	}),
);
