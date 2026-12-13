import { authed } from "@hackerfeed/api-auth";
import { createNotificationService } from "./service";

export const notificationsController = {
	list: authed.notifications.list.handler(({ context }) =>
		createNotificationService(context.database).list(
			context.principal.appUserId,
		),
	),
	markRead: authed.notifications.markRead.handler(({ context, input }) =>
		createNotificationService(context.database).markRead(
			context.principal.appUserId,
			input.through,
		),
	),
	settings: authed.notifications.settings.handler(({ context }) =>
		createNotificationService(context.database).getSettings(
			context.principal.appUserId,
		),
	),
	updateSettings: authed.notifications.updateSettings.handler(
		({ context, input }) =>
			createNotificationService(context.database).updateSettings(
				context.principal.appUserId,
				input,
			),
	),
	subscribePush: authed.notifications.subscribePush.handler(
		({ context, input }) =>
			createNotificationService(context.database).subscribePush(
				context.principal.appUserId,
				input.endpoint,
			),
	),
	unsubscribePush: authed.notifications.unsubscribePush.handler(
		({ context, input }) =>
			createNotificationService(context.database).unsubscribePush(
				context.principal.appUserId,
				input.endpoint,
			),
	),
};
