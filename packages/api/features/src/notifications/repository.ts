import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	hfDailyPaperEntries,
	notificationSettings,
	notifications,
	pushSubscriptions,
} from "@hackerfeed/entity-state/tables";
import {
	and,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNull,
	lt,
	lte,
	max,
	notInArray,
	type SQL,
	sql,
} from "drizzle-orm";

export type NotificationSettingsRow = typeof notificationSettings.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;

/** D1 binds at most 100 parameters per statement. */
const IDS_PER_QUERY = 90;

function chunks<T>(items: T[], size: number): T[][] {
	const result: T[][] = [];
	for (let start = 0; start < items.length; start += size)
		result.push(items.slice(start, start + size));
	return result;
}

export function createNotificationRepository(database: DatabaseContext) {
	/** `selection` gives every column in table order; a reader's existing dedupe key wins. */
	const insertNotifications = (selection: SQL) =>
		database
			.insert(notifications)
			.select(selection)
			.onConflictDoNothing({
				target: [notifications.appUserId, notifications.dedupeKey],
			});

	return {
		async getSettings(
			appUserId: string,
		): Promise<NotificationSettingsRow | null> {
			const [row] = await database
				.select()
				.from(notificationSettings)
				.where(eq(notificationSettings.appUserId, appUserId))
				.limit(1)
				.all();
			return row ?? null;
		},

		/**
		 * Writes the reader's change only if the row is still `expected` (or
		 * still missing), so a digest that committed after `expected` was read
		 * keeps its progress. Returns false when the caller should re-read and retry.
		 */
		async saveSettings(
			row: NotificationSettingsRow,
			expected: NotificationSettingsRow | null,
		): Promise<boolean> {
			if (!expected) {
				const inserted = await database
					.insert(notificationSettings)
					.values(row)
					.onConflictDoNothing()
					.returning({ appUserId: notificationSettings.appUserId })
					.all();
				return inserted.length > 0;
			}
			const { appUserId, ...changes } = row;
			const updated = await database
				.update(notificationSettings)
				.set(changes)
				.where(
					and(
						eq(notificationSettings.appUserId, appUserId),
						sql`${notificationSettings.nextDigestAt} IS ${expected.nextDigestAt}`,
						sql`${notificationSettings.lastDigestDate} IS ${expected.lastDigestDate}`,
						sql`${notificationSettings.digestCursor} IS ${expected.digestCursor}`,
					),
				)
				.returning({ appUserId: notificationSettings.appUserId })
				.all();
			return updated.length > 0;
		},

		listNotifications(appUserId: string, limit: number) {
			return database
				.select()
				.from(notifications)
				.where(eq(notifications.appUserId, appUserId))
				.orderBy(desc(notifications.createdAt), desc(notifications.id))
				.limit(limit)
				.all();
		},

		async countUnread(appUserId: string): Promise<number> {
			const [row] = await database
				.select({ total: count() })
				.from(notifications)
				.where(
					and(
						eq(notifications.appUserId, appUserId),
						isNull(notifications.readAt),
					),
				)
				.all();
			return row?.total ?? 0;
		},

		async markRead(appUserId: string, through: string, readAt: string) {
			await database
				.update(notifications)
				.set({ readAt })
				.where(
					and(
						eq(notifications.appUserId, appUserId),
						isNull(notifications.readAt),
						lte(notifications.createdAt, through),
					),
				)
				.run();
		},

		/** The endpoint moves to this reader if another account on the browser had it. Keeps the newest `keep`. */
		async addPushSubscription(
			appUserId: string,
			endpoint: string,
			createdAt: string,
			keep: number,
		) {
			const newest = database
				.select({ id: pushSubscriptions.id })
				.from(pushSubscriptions)
				.where(eq(pushSubscriptions.appUserId, appUserId))
				.orderBy(desc(pushSubscriptions.createdAt), desc(pushSubscriptions.id))
				.limit(keep);
			await database.batch([
				database
					.insert(pushSubscriptions)
					.values({ appUserId, endpoint, createdAt })
					.onConflictDoUpdate({
						target: pushSubscriptions.endpoint,
						set: { appUserId, createdAt },
					}),
				database
					.delete(pushSubscriptions)
					.where(
						and(
							eq(pushSubscriptions.appUserId, appUserId),
							notInArray(pushSubscriptions.id, newest),
						),
					),
			]);
		},

		async removePushSubscription(appUserId: string, endpoint: string) {
			await database
				.delete(pushSubscriptions)
				.where(
					and(
						eq(pushSubscriptions.appUserId, appUserId),
						eq(pushSubscriptions.endpoint, endpoint),
					),
				)
				.run();
		},

		/**
		 * One `new_papers` notification per reader with instant notifications
		 * and per edition ingested since they turned them on. The unique
		 * dedupe key makes a rerun, or a second run of the same edition, a no-op.
		 * Returns the readers who got one.
		 */
		async fanOutNewPapers(now: string, since: string): Promise<string[]> {
			const rows = await insertNotifications(sql`
				SELECT lower(hex(randomblob(16))), s."appUserId", 'new_papers', 'new_papers:' || r."editionDate", r."editionDate", r."upsertedDailyEntryCount", ${now}, NULL
				FROM "notification_settings" s
				JOIN "hf_ingestion_runs" r
					ON r."status" = 'success'
					AND r."upsertedDailyEntryCount" > 0
					AND r."finishedAt" > s."instantSince"
					AND r."finishedAt" > ${since}
					AND r."finishedAt" <= ${now}
				WHERE s."mode" = 'instant'
				ORDER BY r."finishedAt"
			`)
				.returning({ appUserId: notifications.appUserId })
				.all();
			return rows.map((row) => row.appUserId);
		},

		dueDigests(now: string, limit: number) {
			return database
				.select()
				.from(notificationSettings)
				.where(
					and(
						eq(notificationSettings.mode, "digest"),
						lte(notificationSettings.nextDigestAt, now),
					),
				)
				.orderBy(notificationSettings.nextDigestAt)
				.limit(limit)
				.all();
		},

		/** Papers first stored in (after, through]. */
		async papersStoredBetween(after: string, through: string) {
			const [row] = await database
				.select({
					total: count(),
					latestEdition: max(hfDailyPaperEntries.editionDate),
				})
				.from(hfDailyPaperEntries)
				.where(
					and(
						gt(hfDailyPaperEntries.createdAt, after),
						lte(hfDailyPaperEntries.createdAt, through),
					),
				)
				.all();
			return {
				total: row?.total ?? 0,
				latestEdition: row?.latestEdition ?? null,
			};
		},

		/**
		 * Sends one digest and schedules the next, atomically and only if the
		 * reader's schedule is still the one that was due: a concurrent run, or
		 * a settings change since, makes this a no-op. Returns whether a
		 * notification was created.
		 */
		async completeDigest({
			appUserId,
			dueAt,
			nextDigestAt,
			digest,
		}: {
			appUserId: string;
			dueAt: string;
			nextDigestAt: string;
			digest: {
				localDate: string;
				editionDate: string;
				paperCount: number;
				windowEnd: string;
				createdAt: string;
			} | null;
		}): Promise<boolean> {
			const stillDue = and(
				eq(notificationSettings.appUserId, appUserId),
				eq(notificationSettings.mode, "digest"),
				eq(notificationSettings.nextDigestAt, dueAt),
			);
			const reschedule = database
				.update(notificationSettings)
				.set(
					digest
						? {
								nextDigestAt,
								lastDigestDate: digest.localDate,
								digestCursor: digest.windowEnd,
							}
						: { nextDigestAt },
				)
				.where(stillDue);
			if (!digest) {
				await reschedule.run();
				return false;
			}

			const [inserted] = await database.batch([
				insertNotifications(sql`
					SELECT ${crypto.randomUUID()}, "appUserId", 'daily_digest', ${`daily_digest:${digest.localDate}`}, ${digest.editionDate}, ${digest.paperCount}, ${digest.createdAt}, NULL
					FROM "notification_settings"
					WHERE "appUserId" = ${appUserId} AND "mode" = 'digest' AND "nextDigestAt" = ${dueAt}
				`).returning({ id: notifications.id }),
				reschedule,
			]);
			return inserted.length > 0;
		},

		async pushEndpointsFor(appUserIds: string[]): Promise<string[]> {
			const endpoints: string[] = [];
			for (const ids of chunks(appUserIds, IDS_PER_QUERY)) {
				const rows = await database
					.select({ endpoint: pushSubscriptions.endpoint })
					.from(pushSubscriptions)
					.where(inArray(pushSubscriptions.appUserId, ids))
					.all();
				endpoints.push(...rows.map((row) => row.endpoint));
			}
			return endpoints;
		},

		async forgetPushEndpoints(endpoints: string[]) {
			for (const batch of chunks(endpoints, IDS_PER_QUERY))
				await database
					.delete(pushSubscriptions)
					.where(inArray(pushSubscriptions.endpoint, batch))
					.run();
		},

		async deleteNotificationsBefore(cutoff: string) {
			await database
				.delete(notifications)
				.where(lt(notifications.createdAt, cutoff))
				.run();
		},
	};
}

export type NotificationRepository = ReturnType<
	typeof createNotificationRepository
>;
