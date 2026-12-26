import type { NotificationList } from "@hackerfeed/entity-state/notifications";
import { Context, Effect, Layer, Option } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import type { Fragment, Statement } from "effect/sql/Statement";
import { listOf } from "../sql";

export type ScheduleState = {
	nextDigestAt: string | null;
	lastDigestDate: string | null;
	digestCursor: string | null;
	instantSince: string | null;
};

type DueDigest = {
	appUserId: string;
	nextDigestAt: string;
	lastDigestDate: string | null;
	digestTime: string | null;
	timeZone: string;
};

export type DigestContents = { total: number; latestEdition: string | null };

type DigestCompletion = {
	appUserId: string;
	dueAt: string;
	nextDigestAt: string;
	digest: {
		id: string;
		dedupeKey: string;
		localDate: string;
		editionDate: string;
		paperCount: number;
		windowEnd: string;
		createdAt: string;
	} | null;
};

type NotificationRow = Omit<NotificationList["items"][number], "read"> & {
	readAt: string | null;
};

const UUID_V4 = `lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`;

export class NotificationRepository extends Context.Service<
	NotificationRepository,
	{
		getSchedule(appUserId: string): Effect.Effect<Option.Option<ScheduleState>>;
		/** Returns a row only if the stored schedule is still `expected`. */
		saveSchedule(
			appUserId: string,
			state: ScheduleState,
			expected: ScheduleState | undefined,
			updatedAt: string,
		): Statement<{ appUserId: string }>;
		list(appUserId: string, limit: number): Effect.Effect<NotificationList>;
		markRead(
			appUserId: string,
			through: string,
			readAt: string,
		): Effect.Effect<void>;
		addPushSubscription(
			appUserId: string,
			endpoint: string,
			createdAt: string,
			keep: number,
		): Effect.Effect<void>;
		removePushSubscription(
			appUserId: string,
			endpoint: string,
		): Effect.Effect<void>;
		/** Notifies readers of editions ingested after `since`; returns who, once per notification. */
		fanOutNewPapers(now: string, since: string): Effect.Effect<string[]>;
		dueDigests(now: string, limit: number): Effect.Effect<readonly DueDigest[]>;
		digestContents(
			appUserIds: readonly string[],
			through: string,
		): Effect.Effect<Map<string, DigestContents>>;
		completeDigests(
			completions: readonly DigestCompletion[],
		): Effect.Effect<void>;
		existingNotificationIds(ids: readonly string[]): Effect.Effect<Set<string>>;
		pushEndpointsFor(
			appUserIds: readonly string[],
			limit: number,
		): Effect.Effect<string[]>;
		forgetPushEndpoints(endpoints: readonly string[]): Effect.Effect<void>;
		deleteNotificationsBefore(cutoff: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/NotificationRepository") {
	static readonly layer = Layer.effect(
		NotificationRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const insertNotifications = (selection: Fragment) => sql<{
				appUserId: string;
			}>`
				INSERT INTO notifications
					(id, appUserId, kind, dedupeKey, editionDate, paperCount, createdAt, readAt)
				${selection}
				ON CONFLICT (appUserId, dedupeKey) DO NOTHING
				RETURNING appUserId`;

			const completeDigest = ({
				appUserId,
				dueAt,
				nextDigestAt,
				digest,
			}: DigestCompletion) => {
				const stillDue = sql`appUserId = ${appUserId} AND nextDigestAt = ${dueAt}`;
				if (!digest)
					return [
						sql`UPDATE notification_schedules SET nextDigestAt = ${nextDigestAt} WHERE ${stillDue}`,
					];

				const inserted = sql`EXISTS (SELECT 1 FROM notifications WHERE id = ${digest.id})`;
				return [
					insertNotifications(sql`
						SELECT ${digest.id}, appUserId, 'daily_digest', ${digest.dedupeKey}, ${digest.editionDate}, ${digest.paperCount}, ${digest.createdAt}, NULL
						FROM notification_schedules
						WHERE ${stillDue}`),
					sql`
						UPDATE notification_schedules SET
							nextDigestAt = ${nextDigestAt},
							lastDigestDate = CASE WHEN ${inserted} THEN ${digest.localDate} ELSE lastDigestDate END,
							digestCursor = CASE WHEN ${inserted} THEN ${digest.windowEnd} ELSE digestCursor END
						WHERE ${stillDue}`,
				];
			};

			return {
				getSchedule: Effect.fn("NotificationRepository.getSchedule")(function* (
					appUserId,
				) {
					const [row] = yield* sql<ScheduleState>`
							SELECT nextDigestAt, lastDigestDate, digestCursor, instantSince
							FROM notification_schedules WHERE appUserId = ${appUserId}`;
					return Option.fromUndefinedOr(row);
				}, Effect.orDie),

				saveSchedule: (appUserId, state, expected, updatedAt) =>
					expected
						? sql`
							UPDATE notification_schedules
							SET ${sql.update({ ...state, updatedAt })}
							WHERE appUserId = ${appUserId}
								AND nextDigestAt IS ${expected.nextDigestAt}
								AND lastDigestDate IS ${expected.lastDigestDate}
								AND digestCursor IS ${expected.digestCursor}
							RETURNING appUserId`
						: sql`
							INSERT INTO notification_schedules ${sql.insert({ appUserId, ...state, updatedAt })}
							ON CONFLICT DO NOTHING
							RETURNING appUserId`,

				list: Effect.fn("NotificationRepository.list")(function* (
					appUserId,
					limit,
				) {
					const [rows, [unread]] = yield* sql.batch([
						sql<NotificationRow>`
								SELECT id, kind, editionDate, paperCount, createdAt, readAt
								FROM notifications
								WHERE appUserId = ${appUserId}
								ORDER BY createdAt DESC, id DESC
								LIMIT ${limit}`,
						sql<{ total: number }>`
								SELECT count(*) AS total FROM notifications
								WHERE appUserId = ${appUserId} AND readAt IS NULL`,
					]);
					return {
						items: rows.map(({ readAt, ...notification }) => ({
							...notification,
							read: readAt !== null,
						})),
						unreadCount: unread?.total ?? 0,
					};
				}, Effect.orDie),

				markRead: Effect.fn("NotificationRepository.markRead")(function* (
					appUserId,
					through,
					readAt,
				) {
					yield* sql`
							UPDATE notifications SET readAt = ${readAt}
							WHERE appUserId = ${appUserId} AND readAt IS NULL AND createdAt <= ${through}`;
				}, Effect.orDie),

				addPushSubscription: Effect.fn(
					"NotificationRepository.addPushSubscription",
				)(function* (appUserId, endpoint, createdAt, keep) {
					yield* sql.batch([
						sql`
							INSERT INTO push_subscriptions ${sql.insert({ id: crypto.randomUUID(), appUserId, endpoint, createdAt })}
							ON CONFLICT (endpoint) DO UPDATE SET ${sql.update({ appUserId, createdAt })}`,
						sql`
							DELETE FROM push_subscriptions
							WHERE appUserId = ${appUserId} AND id NOT IN (
								SELECT id FROM push_subscriptions
								WHERE appUserId = ${appUserId}
								ORDER BY createdAt DESC, id DESC
								LIMIT ${keep}
							)`,
					]);
				}, Effect.orDie),

				removePushSubscription: Effect.fn(
					"NotificationRepository.removePushSubscription",
				)(function* (appUserId, endpoint) {
					yield* sql`DELETE FROM push_subscriptions WHERE appUserId = ${appUserId} AND endpoint = ${endpoint}`;
				}, Effect.orDie),

				fanOutNewPapers: Effect.fn("NotificationRepository.fanOutNewPapers")(
					function* (now, since) {
						const rows = yield* insertNotifications(sql`
							SELECT ${sql.literal(UUID_V4)}, s.appUserId, 'new_papers', 'new_papers:' || r.editionDate, r.editionDate, r.upsertedDailyEntryCount, ${now}, NULL
							FROM notification_schedules s
							JOIN user_settings u
								ON u.appUserId = s.appUserId
								AND u.paperNotifications = 'instant'
							JOIN hf_ingestion_runs r
								ON r.status = 'success'
								AND r.upsertedDailyEntryCount > 0
								AND r.finishedAt > s.instantSince
								AND r.finishedAt > ${since}
								AND r.finishedAt <= ${now}
							WHERE true
							ORDER BY r.finishedAt`);
						return rows.map(({ appUserId }) => appUserId);
					},
					Effect.orDie,
				),

				dueDigests: Effect.fn("NotificationRepository.dueDigests")(function* (
					now,
					limit,
				) {
					return yield* sql<DueDigest>`
							SELECT s.appUserId, s.nextDigestAt, s.lastDigestDate, u.digestTime, u.timeZone
							FROM notification_schedules s
							INNER JOIN user_settings u ON u.appUserId = s.appUserId
							WHERE u.paperNotifications = 'digest'
								AND u.timeZone IS NOT NULL
								AND s.nextDigestAt <= ${now}
							ORDER BY s.nextDigestAt
							LIMIT ${limit}`;
				}, Effect.orDie),

				digestContents: Effect.fn("NotificationRepository.digestContents")(
					function* (appUserIds, through) {
						const rows = yield* sql<DigestContents & { appUserId: string }>`
							SELECT s.appUserId, count(e.id) AS total, max(e.editionDate) AS latestEdition
							FROM notification_schedules s
							LEFT JOIN hf_daily_paper_entries e
								ON e.createdAt > s.digestCursor AND e.createdAt <= ${through}
							WHERE s.appUserId IN ${listOf(sql, appUserIds)}
							GROUP BY s.appUserId`;
						return new Map(rows.map((row) => [row.appUserId, row]));
					},
					Effect.orDie,
				),

				completeDigests: Effect.fn("NotificationRepository.completeDigests")(
					function* (completions) {
						yield* sql.batch(completions.flatMap(completeDigest));
					},
					Effect.orDie,
				),

				existingNotificationIds: Effect.fn(
					"NotificationRepository.existingNotificationIds",
				)(function* (ids) {
					const rows = yield* sql<{
						id: string;
					}>`SELECT id FROM notifications WHERE id IN ${listOf(sql, ids)}`;
					return new Set(rows.map(({ id }) => id));
				}, Effect.orDie),

				pushEndpointsFor: Effect.fn("NotificationRepository.pushEndpointsFor")(
					function* (appUserIds, limit) {
						const rows = yield* sql<{ endpoint: string }>`
							SELECT endpoint FROM push_subscriptions
							WHERE appUserId IN ${listOf(sql, appUserIds)}
							LIMIT ${limit}`;
						return rows.map(({ endpoint }) => endpoint);
					},
					Effect.orDie,
				),

				forgetPushEndpoints: Effect.fn(
					"NotificationRepository.forgetPushEndpoints",
				)(function* (endpoints) {
					yield* sql`DELETE FROM push_subscriptions WHERE endpoint IN ${listOf(sql, endpoints)}`;
				}, Effect.orDie),

				deleteNotificationsBefore: Effect.fn(
					"NotificationRepository.deleteNotificationsBefore",
				)(function* (cutoff) {
					yield* sql`DELETE FROM notifications WHERE createdAt < ${cutoff}`;
				}, Effect.orDie),
			};
		}),
	);
}
