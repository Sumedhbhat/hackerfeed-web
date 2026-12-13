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
import { nextDigestOccurrence } from "./schedule";

const DAY_MS = 86_400_000;
const LIST_LIMIT = 30;
export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;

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
	const lastDigestDate = current?.lastDigestDate ?? null;
	const enteringDigest = input.mode === "digest" && current?.mode !== "digest";

	return {
		appUserId,
		mode: input.mode,
		digestTime: input.digestTime,
		timeZone: input.timeZone,
		lastDigestDate,
		digestCursor: enteringDigest
			? later(
					current?.digestCursor,
					new Date(now.getTime() - DAY_MS).toISOString(),
				)
			: (current?.digestCursor ?? null),
		instantSince:
			input.mode === "instant" && current?.mode !== "instant"
				? nowIso
				: (current?.instantSince ?? null),
		nextDigestAt:
			input.mode === "digest"
				? nextDigestOccurrence(now, {
						...input,
						lastDigestDate,
					}).at.toISOString()
				: null,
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

		async updateSettings(appUserId: string, input: NotificationSettingsInput) {
			const current = await repository.getSettings(appUserId);
			const row = applySettings(appUserId, current, input, now());
			await repository.saveSettings(row);
			return toSettings(row);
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
