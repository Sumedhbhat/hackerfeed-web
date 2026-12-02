import { authed } from "@hackerfeed/api-auth";
import { createAppearanceService } from "./service";

export const accountController = {
	me: authed.account.me.handler(({ context }) =>
		createAppearanceService(context.database).getAccount(
			context.principal.appUserId,
		),
	),
};

export const preferencesController = {
	update: authed.preferences.update.handler(({ context, input }) =>
		createAppearanceService(context.database).updatePreferences(
			context.principal.appUserId,
			input,
		),
	),
};

export const palettesController = {
	list: authed.palettes.list.handler(({ context }) =>
		createAppearanceService(context.database).listPalettes(
			context.principal.appUserId,
		),
	),
	create: authed.palettes.create.handler(({ context, input }) =>
		createAppearanceService(context.database).createPalette(
			context.principal.appUserId,
			input,
		),
	),
	update: authed.palettes.update.handler(
		({ context, input: { id, ...palette } }) =>
			createAppearanceService(context.database).updatePalette(
				context.principal.appUserId,
				id,
				palette,
			),
	),
	delete: authed.palettes.delete.handler(({ context, input }) =>
		createAppearanceService(context.database).deletePalette(
			context.principal.appUserId,
			input.id,
		),
	),
};
