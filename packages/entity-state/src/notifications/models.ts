import type {
	notificationListOutputSchema,
	notificationScheduleSchema,
	notificationSchema,
	pushSubscriptionInputSchema,
} from "./schemas";

export const notificationModes = ["off", "instant", "digest"] as const;
export type NotificationMode = (typeof notificationModes)[number];

export const notificationKinds = ["new_papers", "daily_digest"] as const;
export type NotificationKind = (typeof notificationKinds)[number];

export const isDigestTime = (value: string) =>
	/^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function isTimeZone(value: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

export const DEFAULT_DIGEST_TIME = "08:00";

export type NotificationSchedule = typeof notificationScheduleSchema.Type;

export type Notification = typeof notificationSchema.Type;

export type NotificationList = typeof notificationListOutputSchema.Type;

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

export type PushSubscriptionInput = typeof pushSubscriptionInputSchema.Type;
