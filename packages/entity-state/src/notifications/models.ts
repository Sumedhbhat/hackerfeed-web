import { z } from "zod";

export const notificationModes = ["off", "instant", "digest"] as const;
export const notificationModeSchema = z.enum(notificationModes);
export type NotificationMode = z.infer<typeof notificationModeSchema>;

export const notificationKinds = ["new_papers", "daily_digest"] as const;
export type NotificationKind = (typeof notificationKinds)[number];

/** A wall-clock time in the reader's own time zone, 24-hour `HH:MM`. */
export const digestTimeSchema = z
	.string()
	.regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 08:00");

function canonicalTimeZone(value: string): string | null {
	try {
		return new Intl.DateTimeFormat("en-US", {
			timeZone: value,
		}).resolvedOptions().timeZone;
	} catch {
		return null;
	}
}

/** An IANA time zone such as `Europe/London`, in its canonical spelling. */
export const timeZoneSchema = z
	.string()
	.min(1)
	.max(64)
	.transform((value, context) => {
		const zone = canonicalTimeZone(value);
		if (!zone) {
			context.addIssue({ code: "custom", message: "Unknown time zone" });
			return z.NEVER;
		}
		return zone;
	});

export const DEFAULT_DIGEST_TIME = "08:00";

export const notificationSettingsSchema = z.object({
	mode: notificationModeSchema,
	digestTime: digestTimeSchema,
	/** Null until the reader first saves; the browser's zone is used until then. */
	timeZone: z.string().nullable(),
	/** When the next digest is due, in UTC. Null unless the mode is `digest`. */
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
	/** The newest paper edition it covers, `YYYY-MM-DD`. */
	editionDate: z.string(),
	paperCount: z.number().int().nonnegative(),
	/** UTC. */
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

/**
 * The push services of Chrome, Edge, Firefox and Safari. HackerFeed only ever
 * sends a push to one of these, so a reader can't point the API at any other host.
 */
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
