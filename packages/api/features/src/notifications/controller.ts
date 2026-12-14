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
	schedule: authed.notifications.schedule.handler(({ context }) =>
		createNotificationService(context.database).schedule(
			context.principal.appUserId,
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
