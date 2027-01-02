import { z } from "zod";
import { paletteSchema, themeModeSchema } from "../appearance/models";
import { chatProviderIdSchema } from "../chat-providers/models";
import {
	digestTimeSchema,
	notificationModeSchema,
	timeZoneSchema,
} from "../notifications/models";

export const settingNameSchema = z.enum([
	"theme",
	"palette",
	"chatProvider",
	"paperNotifications",
	"digestTime",
	"timeZone",
	"cardView",
]);
export type SettingName = z.infer<typeof settingNameSchema>;

const { enum: name } = settingNameSchema;

export const settingChangeSchema = z.discriminatedUnion("name", [
	z.object({ name: z.literal(name.theme), value: themeModeSchema }).strict(),
	z
		.object({ name: z.literal(name.palette), value: z.string().min(1).max(64) })
		.strict(),
	z
		.object({ name: z.literal(name.chatProvider), value: chatProviderIdSchema })
		.strict(),
	z
		.object({
			name: z.literal(name.paperNotifications),
			value: notificationModeSchema,
		})
		.strict(),
	z
		.object({ name: z.literal(name.digestTime), value: digestTimeSchema })
		.strict(),
	z.object({ name: z.literal(name.timeZone), value: timeZoneSchema }).strict(),
	z.object({ name: z.literal(name.cardView), value: z.boolean() }).strict(),
]);
export type SettingChange = z.infer<typeof settingChangeSchema>;

export const settingsUpdateInputSchema = z
	.object({
		changes: z
			.array(settingChangeSchema)
			.min(1)
			.max(settingNameSchema.options.length)
			.refine(
				(changes) =>
					new Set(changes.map((change) => change.name)).size === changes.length,
				"Change each setting once",
			),
	})
	.strict();
export type SettingsUpdateInput = z.infer<typeof settingsUpdateInputSchema>;

export const settingsSchema = z.object({
	theme: themeModeSchema,
	palette: paletteSchema,
	chatProvider: chatProviderIdSchema,
	paperNotifications: notificationModeSchema,
	digestTime: digestTimeSchema,
	timeZone: z.string().nullable(),
	cardView: z.boolean(),
	saved: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;
