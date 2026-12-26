import type {
	NotificationList,
	NotificationMode,
	NotificationSchedule,
} from "@hackerfeed/entity-state/notifications";
import { Clock, Context, Effect, Layer, Option } from "effect";
import type { Statement } from "effect/sql/Statement";
import { NotificationRepository, type ScheduleState } from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";

const DAY_MS = 86_400_000;
const LIST_LIMIT = 30;
export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;

export type NotificationPreferences = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string | null;
};

const later = (a: string | null | undefined, b: string) => (a && a > b ? a : b);

function lastDigestDateIn(
	previous: NotificationPreferences,
	schedule: ScheduleState | undefined,
	timeZone: string | null,
): string | null {
	if (!schedule?.lastDigestDate) return null;
	if (!timeZone || previous.timeZone === timeZone || !schedule.digestCursor)
		return schedule.lastDigestDate;
	return localDateAt(new Date(schedule.digestCursor), timeZone);
}

function digestCursor(
	previous: NotificationPreferences,
	schedule: ScheduleState | undefined,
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
	schedule: ScheduleState | undefined,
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
	schedule: ScheduleState | undefined,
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

const currentDate = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms));
const timestamp = Effect.map(currentDate, (date) => date.toISOString());

export class NotificationService extends Context.Service<
	NotificationService,
	{
		schedule(appUserId: string): Effect.Effect<NotificationSchedule>;
		/** The write that brings the digest schedule in line with `next`; run it in the batch that saves the settings. */
		scheduleWrite(
			appUserId: string,
			previous: NotificationPreferences,
			next: NotificationPreferences,
		): Effect.Effect<Statement<{ appUserId: string }>>;
		list(appUserId: string): Effect.Effect<NotificationList>;
		markRead(appUserId: string, through: string): Effect.Effect<void>;
		subscribePush(appUserId: string, endpoint: string): Effect.Effect<void>;
		unsubscribePush(appUserId: string, endpoint: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/NotificationService") {
	static readonly layer = Layer.effect(
		NotificationService,
		Effect.gen(function* () {
			const repository = yield* NotificationRepository;

			return {
				schedule: Effect.fn("NotificationService.schedule")(
					function* (appUserId) {
						const schedule = yield* repository.getSchedule(appUserId);
						return {
							nextDigestAt:
								Option.getOrUndefined(schedule)?.nextDigestAt ?? null,
						};
					},
				),

				scheduleWrite: Effect.fn("NotificationService.scheduleWrite")(
					function* (appUserId, previous, next) {
						const schedule = Option.getOrUndefined(
							yield* repository.getSchedule(appUserId),
						);
						const now = yield* currentDate;
						return repository.saveSchedule(
							appUserId,
							reschedule(previous, schedule, next, now),
							schedule,
							now.toISOString(),
						);
					},
				),

				list: (appUserId) => repository.list(appUserId, LIST_LIMIT),

				markRead: Effect.fn("NotificationService.markRead")(
					function* (appUserId, through) {
						yield* repository.markRead(
							appUserId,
							new Date(through).toISOString(),
							yield* timestamp,
						);
					},
				),

				subscribePush: Effect.fn("NotificationService.subscribePush")(
					function* (appUserId, endpoint) {
						yield* repository.addPushSubscription(
							appUserId,
							endpoint,
							yield* timestamp,
							MAX_PUSH_SUBSCRIPTIONS_PER_USER,
						);
					},
				),

				unsubscribePush: repository.removePushSubscription,
			};
		}),
	).pipe(Layer.provide(NotificationRepository.layer));
}
