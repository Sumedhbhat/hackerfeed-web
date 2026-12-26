import { ErrorReporter, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { PaletteNotFound } from "../appearance/contract";
import { settingsSchema, settingsUpdateInputSchema } from "./models";

export class TimeZoneRequired extends Schema.TaggedError<TimeZoneRequired>()(
	"TimeZoneRequired",
	{},
) {
	readonly [ErrorReporter.ignore] = true;
}

export const settingsRpcs = RpcGroup.make(
	Rpc.make("settings.get", { success: settingsSchema }),
	Rpc.make("settings.update", {
		payload: settingsUpdateInputSchema,
		success: settingsSchema,
		error: Schema.Union([PaletteNotFound, TimeZoneRequired]),
	}),
);
