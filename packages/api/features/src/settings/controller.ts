import { authed } from "@hackerfeed/api-auth";
import { createSettingsService } from "./service";

export const settingsController = {
	get: authed.settings.get.handler(({ context }) =>
		createSettingsService(context.database).get(context.principal.appUserId),
	),
	update: authed.settings.update.handler(({ context, input }) =>
		createSettingsService(context.database).update(
			context.principal.appUserId,
			input.changes,
		),
	),
};
