import { CurrentReader } from "@hackerfeed/api-auth";
import { notificationsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect } from "effect";
import { NotificationService } from "./service";

export const notificationsController = Effect.gen(function* () {
	const { appUserId } = yield* CurrentReader;
	const notifications = yield* NotificationService;

	return notificationsRpcs.of({
		"notifications.list": () => notifications.list(appUserId),
		"notifications.markRead": ({ through }) =>
			notifications.markRead(appUserId, through),
		"notifications.schedule": () => notifications.schedule(appUserId),
		"notifications.subscribePush": ({ endpoint }) =>
			notifications.subscribePush(appUserId, endpoint),
		"notifications.unsubscribePush": ({ endpoint }) =>
			notifications.unsubscribePush(appUserId, endpoint),
	});
});
