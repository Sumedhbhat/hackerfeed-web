import { Rpc, RpcGroup } from "effect/rpc";
import {
	markNotificationsReadInputSchema,
	notificationListOutputSchema,
	notificationScheduleSchema,
	pushSubscriptionInputSchema,
} from "./schemas";

export const notificationsRpcs = RpcGroup.make(
	Rpc.make("notifications.list", { success: notificationListOutputSchema }),
	Rpc.make("notifications.markRead", {
		payload: markNotificationsReadInputSchema,
	}),
	Rpc.make("notifications.schedule", { success: notificationScheduleSchema }),
	Rpc.make("notifications.subscribePush", {
		payload: pushSubscriptionInputSchema,
	}),
	Rpc.make("notifications.unsubscribePush", {
		payload: pushSubscriptionInputSchema,
	}),
);
