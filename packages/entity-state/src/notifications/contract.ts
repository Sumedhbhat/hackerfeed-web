import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	markNotificationsReadInputSchema,
	notificationListOutputSchema,
	notificationScheduleSchema,
	pushSubscriptionInputSchema,
} from "./models";

export const notificationsContract = {
	list: oc.output(notificationListOutputSchema),
	markRead: oc.input(markNotificationsReadInputSchema).output(z.void()),
	schedule: oc.output(notificationScheduleSchema),
	subscribePush: oc.input(pushSubscriptionInputSchema).output(z.void()),
	unsubscribePush: oc.input(pushSubscriptionInputSchema).output(z.void()),
};
