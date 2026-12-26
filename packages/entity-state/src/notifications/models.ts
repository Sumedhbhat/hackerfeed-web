import { z } from "zod";
import { alertedStorySchema } from "../interest-alerts/models";

export const notificationModes = ["off", "instant", "digest"] as const;
export const notificationModeSchema = z.enum(notificationModes);
export type NotificationMode = z.infer<typeof notificationModeSchema>;

export const paperNotificationKinds = ["new_papers", "daily_digest"] as const;
export const notificationKinds = [
	...paperNotificationKinds,
	"story_alert",
] as const;
export type NotificationKind = (typeof notificationKinds)[number];

export const digestTimeSchema = z
	.string()
	.regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 08:00");

export function isTimeZone(value: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

export const timeZoneSchema = z
	.string()
	.min(1)
	.max(64)
	.refine(isTimeZone, "Unknown time zone");

export const DEFAULT_DIGEST_TIME = "08:00";

export const notificationScheduleSchema = z.object({
	nextDigestAt: z.iso.datetime().nullable(),
});
export type NotificationSchedule = z.infer<typeof notificationScheduleSchema>;

const notificationFields = {
	id: z.string(),
	createdAt: z.iso.datetime(),
	read: z.boolean(),
};

export const paperNotificationSchema = z.object({
	...notificationFields,
	kind: z.enum(paperNotificationKinds),
	editionDate: z.string(),
	paperCount: z.number().int().nonnegative(),
});
export type PaperNotification = z.infer<typeof paperNotificationSchema>;

/** A story on a topic the reader follows took off on Hacker News. */
export const storyAlertNotificationSchema = z.object({
	...notificationFields,
	kind: z.literal("story_alert"),
	story: alertedStorySchema,
});
export type StoryAlertNotification = z.infer<
	typeof storyAlertNotificationSchema
>;

export const notificationSchema = z.discriminatedUnion("kind", [
	paperNotificationSchema,
	storyAlertNotificationSchema,
]);
export type Notification = z.infer<typeof notificationSchema>;

export const notificationListOutputSchema = z.object({
	items: z.array(notificationSchema),
	unreadCount: z.number().int().nonnegative(),
});
export type NotificationList = z.infer<typeof notificationListOutputSchema>;

export const markNotificationsReadInputSchema = z
	.object({ through: z.iso.datetime() })
	.strict();

export const PUSH_SERVICE_HOSTS = [
	"fcm.googleapis.com",
	".push.services.mozilla.com",
	".notify.windows.com",
	".push.apple.com",
] as const;

export function isPushServiceEndpoint(endpoint: string): boolean {
	let url: URL;
	try {
		url = new URL(endpoint);
	} catch {
		return false;
	}
	if (url.protocol !== "https:" || url.port !== "" || url.username)
		return false;
	return PUSH_SERVICE_HOSTS.some((host) =>
		host.startsWith(".") ? url.hostname.endsWith(host) : url.hostname === host,
	);
}

export const pushSubscriptionInputSchema = z
	.object({
		endpoint: z
			.string()
			.max(2048)
			.refine(isPushServiceEndpoint, "Not a browser push service"),
	})
	.strict();
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;
