import type { pushSubscriptions } from "@hackerfeed/entity-state/tables";
import { isoAt } from "../defaults";
import { demoUser } from "./app-users";

export type PushSubscription = typeof pushSubscriptions.$inferSelect;

export const demoPushSubscription: PushSubscription = {
	id: "8a2f4c6e-1b3d-4e5f-9a7b-0c1d2e3f4a5b",
	appUserId: demoUser.id,
	endpoint: "https://fcm.googleapis.com/fcm/send/demo",
	createdAt: isoAt("09:00:00"),
};

export const createFrom = (
	fields: Partial<PushSubscription> = {},
): PushSubscription => ({ ...demoPushSubscription, ...fields });

export const rows: PushSubscription[] = [];
