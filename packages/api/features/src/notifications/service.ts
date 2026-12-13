import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	DEFAULT_DIGEST_TIME,
	type Notification,
	type NotificationList,
	type NotificationSettings,
	type NotificationSettingsInput,
} from "@hackerfeed/entity-state/notifications";
import {
	createNotificationRepository,
	type NotificationRow,
	type NotificationSettingsRow,
} from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";

const DAY_MS = 86_400_000;
const LIST_LIMIT = 30;
export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;
const SAVE_ATTEMPTS = 3;

const toSettings = (
	row: NotificationSettingsRow | null,
): NotificationSettings => ({
	mode: row?.mode ?? "off",
	digestTime: row?.digestTime ?? DEFAULT_DIGEST_TIME,
	timeZone: row?.timeZone ?? null,
	nextDigestAt: row?.mode === "digest" ? row.nextDigestAt : null,
});

const toNotification = (row: NotificationRow): Notification => ({
	id: row.id,
	kind: row.kind,
	editionDate: row.editionDate,
	paperCount: row.paperCount,
	createdAt: row.createdAt,
	read: row.readAt !== null,
});

const later = (a: string | null | undefined, b: string) => (a && a > b ? a : b);

/** Recomputed only when the schedule changes, so saving the same settings keeps a digest that is due. */
function nextDigestAt(
	current: NotificationSettingsRow | null,
	input: NotificationSettingsInput,
	lastDigestDate: string | null,
	now: Date,
): string | null {
	if (input.mode !== "digest") return null;
	const unchanged =
		current?.mode === "digest" &&
		current.digestTime === input.digestTime &&
		current.timeZone === input.timeZone;
	if (unchanged && current.nextDigestAt) return current.nextDigestAt;
	return nextDigestOccurrence(now, {
		...input,
		lastDigestDate,
	}).at.toISOString();
}

/**
 * The day of the last digest in the reader's new zone. It went out at about
 * the cursor, so moving west doesn't skip a day and moving east doesn't
 * send a second digest the same day.
 */
function lastDigestDateIn(
	current: NotificationSettingsRow | null,
	timeZone: string,
): string | null {
	if (!current?.lastDigestDate) return null;
	if (current.timeZone === timeZone || !current.digestCursor)
		return current.lastDigestDate;
	return localDateAt(new Date(current.digestCursor), timeZone);
}

/** Where the next digest starts: papers since the last day, or since now if instant notifications already covered them. */
function digestCursor(
	current: NotificationSettingsRow | null,
	input: NotificationSettingsInput,
	now: Date,
): string | null {
	const cursor = current?.digestCursor ?? null;
	if (input.mode !== "digest" || current?.mode === "digest") return cursor;
	const from =
		current?.mode === "instant" ? now : new Date(now.getTime() - DAY_MS);
	return later(cursor, from.toISOString());
}

/**
 * The settings to store when a reader saves. Turning digests on covers the
 * last day's papers, never older ones, and turning instant notifications on
 * counts only editions ingested from now.
 */
export function applySettings(
	appUserId: string,
	current: NotificationSettingsRow | null,
	input: NotificationSettingsInput,
	now: Date,
): NotificationSettingsRow {
	const nowIso = now.toISOString();
	const lastDigestDate = lastDigestDateIn(current, input.timeZone);

	return {
		appUserId,
		mode: input.mode,
		digestTime: input.digestTime,
		timeZone: input.timeZone,
		lastDigestDate,
		digestCursor: digestCursor(current, input, now),
		instantSince:
			input.mode === "instant" && current?.mode !== "instant"
				? nowIso
				: (current?.instantSince ?? null),
		nextDigestAt: nextDigestAt(current, input, lastDigestDate, now),
		updatedAt: nowIso,
	};
}

export function createNotificationService(
	database: DatabaseContext,
	{ now = () => new Date() }: { now?: () => Date } = {},
) {
	const repository = createNotificationRepository(database);

	return {
		async getSettings(appUserId: string) {
			return toSettings(await repository.getSettings(appUserId));
		},

		/** Retries if a digest commits between reading and saving, so its progress is kept. */
		async updateSettings(appUserId: string, input: NotificationSettingsInput) {
			for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
				const current = await repository.getSettings(appUserId);
				const row = applySettings(appUserId, current, input, now());
				if (await repository.saveSettings(row, current)) return toSettings(row);
			}
			throw new Error("Notification settings kept changing while saving");
		},

		async list(appUserId: string): Promise<NotificationList> {
			const [rows, unreadCount] = await Promise.all([
				repository.listNotifications(appUserId, LIST_LIMIT),
				repository.countUnread(appUserId),
			]);
			return { items: rows.map(toNotification), unreadCount };
		},

		markRead(appUserId: string, through: string) {
			return repository.markRead(
				appUserId,
				new Date(through).toISOString(),
				now().toISOString(),
			);
		},

		subscribePush(appUserId: string, endpoint: string) {
			return repository.addPushSubscription(
				appUserId,
				endpoint,
				now().toISOString(),
				MAX_PUSH_SUBSCRIPTIONS_PER_USER,
			);
		},

		unsubscribePush(appUserId: string, endpoint: string) {
			return repository.removePushSubscription(appUserId, endpoint);
		},
	};
}
