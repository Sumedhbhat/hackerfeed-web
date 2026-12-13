import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	markNotificationsReadInputSchema,
	notificationListOutputSchema,
	notificationSettingsInputSchema,
	notificationSettingsSchema,
	pushSubscriptionInputSchema,
} from "./models";

export const notificationsContract = {
	list: oc.output(notificationListOutputSchema),
	markRead: oc.input(markNotificationsReadInputSchema).output(z.void()),
	settings: oc.output(notificationSettingsSchema),
	updateSettings: oc
		.input(notificationSettingsInputSchema)
		.output(notificationSettingsSchema),
	subscribePush: oc.input(pushSubscriptionInputSchema).output(z.void()),
	unsubscribePush: oc.input(pushSubscriptionInputSchema).output(z.void()),
};
