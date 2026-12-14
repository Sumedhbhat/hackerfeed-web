import { z } from "zod";

export const notificationModes = ["off", "instant", "digest"] as const;
export const notificationModeSchema = z.enum(notificationModes);
export type NotificationMode = z.infer<typeof notificationModeSchema>;

export const notificationKinds = ["new_papers", "daily_digest"] as const;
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

export const notificationSettingsSchema = z.object({
	mode: notificationModeSchema,
	digestTime: digestTimeSchema,
	timeZone: z.string().nullable(),
	nextDigestAt: z.iso.datetime().nullable(),
});
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

export const notificationSettingsInputSchema = z
	.object({
		mode: notificationModeSchema,
		digestTime: digestTimeSchema,
		timeZone: timeZoneSchema,
	})
	.strict();
export type NotificationSettingsInput = z.infer<
	typeof notificationSettingsInputSchema
>;

export const notificationSchema = z.object({
	id: z.string(),
	kind: z.enum(notificationKinds),
	editionDate: z.string(),
	paperCount: z.number().int().nonnegative(),
	createdAt: z.iso.datetime(),
	read: z.boolean(),
});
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
