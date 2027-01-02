import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type {
	Notification,
	NotificationList,
	NotificationMode,
	NotificationSchedule,
} from "@hackerfeed/entity-state/notifications";
import { toAlertedStory } from "../interest-alerts/service";
import {
	createNotificationRepository,
	type NotificationRow,
	type NotificationScheduleRow,
	type ScheduleState,
} from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";

const DAY_MS = 86_400_000;
const LIST_LIMIT = 30;
export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;

export type NotificationPreferences = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string | null;
};

function toNotifications(row: NotificationRow): Notification[] {
	const base = {
		id: row.id,
		createdAt: row.createdAt,
		read: row.readAt !== null,
	};
	if (row.kind === "story_alert")
		return row.story
			? [{ ...base, kind: row.kind, story: toAlertedStory(row.story) }]
			: [];
	if (row.editionDate === null || row.paperCount === null) return [];
	return [
		{
			...base,
			kind: row.kind,
			editionDate: row.editionDate,
			paperCount: row.paperCount,
		},
	];
}

const later = (a: string | null | undefined, b: string) => (a && a > b ? a : b);

function lastDigestDateIn(
	previous: NotificationPreferences,
	schedule: NotificationScheduleRow | null,
	timeZone: string | null,
): string | null {
	if (!schedule?.lastDigestDate) return null;
	if (!timeZone || previous.timeZone === timeZone || !schedule.digestCursor)
		return schedule.lastDigestDate;
	return localDateAt(new Date(schedule.digestCursor), timeZone);
}

function digestCursor(
	previous: NotificationPreferences,
	schedule: NotificationScheduleRow | null,
	next: NotificationPreferences,
	now: Date,
): string | null {
	const cursor = schedule?.digestCursor ?? null;
	if (next.mode !== "digest" || previous.mode === "digest") return cursor;
	const from =
		previous.mode === "instant" ? now : new Date(now.getTime() - DAY_MS);
	return later(cursor, from.toISOString());
}

function nextDigestAt(
	previous: NotificationPreferences,
	schedule: NotificationScheduleRow | null,
	next: NotificationPreferences,
	lastDigestDate: string | null,
	now: Date,
): string | null {
	if (next.mode !== "digest" || !next.timeZone) return null;
	const unchanged =
		previous.mode === "digest" &&
		previous.digestTime === next.digestTime &&
		previous.timeZone === next.timeZone;
	if (unchanged && schedule?.nextDigestAt) return schedule.nextDigestAt;
	return nextDigestOccurrence(now, {
		digestTime: next.digestTime,
		timeZone: next.timeZone,
		lastDigestDate,
	}).at.toISOString();
}

export function reschedule(
	previous: NotificationPreferences,
	schedule: NotificationScheduleRow | null,
	next: NotificationPreferences,
	now: Date,
): ScheduleState {
	const lastDigestDate = lastDigestDateIn(previous, schedule, next.timeZone);
	return {
		lastDigestDate,
		digestCursor: digestCursor(previous, schedule, next, now),
		instantSince:
			next.mode === "instant" && previous.mode !== "instant"
				? now.toISOString()
				: (schedule?.instantSince ?? null),
		nextDigestAt: nextDigestAt(previous, schedule, next, lastDigestDate, now),
	};
}

export function createNotificationService(
	database: DatabaseContext,
	{ now = () => new Date() }: { now?: () => Date } = {},
) {
	const repository = createNotificationRepository(database);

	return {
		async schedule(appUserId: string): Promise<NotificationSchedule> {
			const row = await repository.getSchedule(appUserId);
			return { nextDigestAt: row?.nextDigestAt ?? null };
		},

		async scheduleWrite(
			appUserId: string,
			previous: NotificationPreferences,
			next: NotificationPreferences,
		) {
			const schedule = await repository.getSchedule(appUserId);
			const at = now();
			return {
				write: repository.saveSchedule(
					appUserId,
					reschedule(previous, schedule, next, at),
					schedule,
					at.toISOString(),
				),
			};
		},

		async list(appUserId: string): Promise<NotificationList> {
			const [rows, unreadCount] = await Promise.all([
				repository.listNotifications(appUserId, LIST_LIMIT),
				repository.countUnread(appUserId),
			]);
			return { items: rows.flatMap(toNotifications), unreadCount };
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
