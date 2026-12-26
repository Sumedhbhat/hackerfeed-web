import { Schema } from "effect";
import { themeModes } from "../appearance/models";
import { paletteSchema } from "../appearance/schemas";
import { chatProviderIds } from "../chat-providers/models";
import { notificationModes } from "../notifications/models";
import { digestTimeSchema, timeZoneSchema } from "../notifications/schemas";

const themeSchema = Schema.Literals(themeModes);
const chatProviderSchema = Schema.Literals(chatProviderIds);
const notificationModeSchema = Schema.Literals(notificationModes);

const change = <const Name extends string, Value extends Schema.Top>(
	name: Name,
	value: Value,
) => Schema.Struct({ name: Schema.Literal(name), value });

const settingChanges = [
	change("theme", themeSchema),
	change("palette", Schema.String.check(Schema.isBetweenLength(1, 64))),
	change("chatProvider", chatProviderSchema),
	change("paperNotifications", notificationModeSchema),
	change("digestTime", digestTimeSchema),
	change("timeZone", timeZoneSchema),
] as const;

export const settingChangeSchema = Schema.Union(settingChanges);
export type SettingChange = typeof settingChangeSchema.Type;
export type SettingName = SettingChange["name"];

export const settingsUpdateInputSchema = Schema.Struct({
	changes: Schema.Array(settingChangeSchema).check(
		Schema.isBetweenLength(1, settingChanges.length),
		Schema.makeFilter(
			(changes) =>
				new Set(changes.map(({ name }) => name)).size === changes.length ||
				"Change each setting once",
		),
	),
});
export type SettingsUpdateInput = typeof settingsUpdateInputSchema.Type;

export const settingsSchema = Schema.Struct({
	theme: themeSchema,
	palette: paletteSchema,
	chatProvider: chatProviderSchema,
	paperNotifications: notificationModeSchema,
	digestTime: digestTimeSchema,
	timeZone: Schema.NullOr(Schema.String),
	saved: Schema.Boolean,
});
export type Settings = typeof settingsSchema.Type;
