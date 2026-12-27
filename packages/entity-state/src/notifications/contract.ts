import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import {
	markNotificationsReadInputSchema,
	notificationListOutputSchema,
	notificationScheduleSchema,
	pushSubscriptionInputSchema,
} from "./schemas";

export const notificationsRpcs = RpcGroup.make(
	procedure("notifications.list", { success: notificationListOutputSchema }),
	procedure("notifications.markRead", {
		payload: markNotificationsReadInputSchema,
	}),
	procedure("notifications.schedule", { success: notificationScheduleSchema }),
	procedure("notifications.subscribePush", {
		payload: pushSubscriptionInputSchema,
	}),
	procedure("notifications.unsubscribePush", {
		payload: pushSubscriptionInputSchema,
	}),
);
