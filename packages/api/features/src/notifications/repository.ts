import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	hfDailyPaperEntries,
	interestAlerts,
	notificationSchedules,
	notifications,
	pushSubscriptions,
	userSettings,
} from "@hackerfeed/entity-state/tables";
import {
	and,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNotNull,
	isNull,
	lt,
	lte,
	max,
	notInArray,
	type SQL,
	sql,
} from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

export type NotificationScheduleRow = typeof notificationSchedules.$inferSelect;
export type ScheduleState = Omit<
	NotificationScheduleRow,
	"appUserId" | "updatedAt"
>;
export type NotificationRow = typeof notifications.$inferSelect & {
	story: typeof interestAlerts.$inferSelect | null;
};

const UUID_V4 = sql.raw(
	`lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`,
);

const IDS_PER_QUERY = 90;

function chunks<T>(items: T[], size: number): T[][] {
	const result: T[][] = [];
	for (let start = 0; start < items.length; start += size)
		result.push(items.slice(start, start + size));
	return result;
}

export function createNotificationRepository(database: DatabaseContext) {
	const insertNotifications = (selection: SQL) =>
		database
			.insert(notifications)
			.select(selection)
			.onConflictDoNothing({
				target: [notifications.appUserId, notifications.dedupeKey],
			});

	return {
		async getSchedule(
			appUserId: string,
		): Promise<NotificationScheduleRow | null> {
			const [row] = await database
				.select()
				.from(notificationSchedules)
				.where(eq(notificationSchedules.appUserId, appUserId))
				.limit(1)
				.all();
			return row ?? null;
		},

		saveSchedule(
			appUserId: string,
			state: ScheduleState,
			expected: NotificationScheduleRow | null,
			updatedAt: string,
		) {
			if (!expected)
				return database
					.insert(notificationSchedules)
					.values({ appUserId, ...state, updatedAt })
					.onConflictDoNothing()
					.returning({ appUserId: notificationSchedules.appUserId });
			return database
				.update(notificationSchedules)
				.set({ ...state, updatedAt })
				.where(
					and(
						eq(notificationSchedules.appUserId, appUserId),
						sql`${notificationSchedules.nextDigestAt} IS ${expected.nextDigestAt}`,
						sql`${notificationSchedules.lastDigestDate} IS ${expected.lastDigestDate}`,
						sql`${notificationSchedules.digestCursor} IS ${expected.digestCursor}`,
					),
				)
				.returning({ appUserId: notificationSchedules.appUserId });
		},

		async listNotifications(
			appUserId: string,
			limit: number,
		): Promise<NotificationRow[]> {
			const rows = await database
				.select({ notification: notifications, story: interestAlerts })
				.from(notifications)
				.leftJoin(
					interestAlerts,
					eq(interestAlerts.id, notifications.storyAlertId),
				)
				.where(eq(notifications.appUserId, appUserId))
				.orderBy(desc(notifications.createdAt), desc(notifications.id))
				.limit(limit)
				.all();
			return rows.map(({ notification, story }) => ({
				...notification,
				story,
			}));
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

		async fanOutNewPapers(now: string, since: string): Promise<string[]> {
			const rows = await insertNotifications(sql`
				SELECT ${UUID_V4}, s."appUserId", 'new_papers', 'new_papers:' || r."editionDate", r."editionDate", r."upsertedDailyEntryCount", ${now}, NULL, NULL
				FROM "notification_schedules" s
				JOIN "user_settings" u
					ON u."appUserId" = s."appUserId"
					AND u."paperNotifications" = 'instant'
				JOIN "hf_ingestion_runs" r
					ON r."status" = 'success'
					AND r."upsertedDailyEntryCount" > 0
					AND r."finishedAt" > s."instantSince"
					AND r."finishedAt" > ${since}
					AND r."finishedAt" <= ${now}
				ORDER BY r."finishedAt"
			`)
				.returning({ appUserId: notifications.appUserId })
				.all();
			return rows.map((row) => row.appUserId);
		},

		async fanOutStoryAlerts(now: string, since: string): Promise<string[]> {
			const rows = await insertNotifications(sql`
				SELECT ${UUID_V4}, a."appUserId", 'story_alert', 'story_alert:' || a."id", NULL, NULL, ${now}, NULL, a."id"
				FROM "interest_alerts" a
				JOIN "interest_alert_settings" s
					ON s."appUserId" = a."appUserId" AND s."enabled" = 1
				WHERE a."createdAt" > strftime('%Y-%m-%d %H:%M:%S', ${since})
					AND a."createdAt" <= strftime('%Y-%m-%d %H:%M:%S', ${now})
				ORDER BY a."createdAt"
			`)
				.returning({ appUserId: notifications.appUserId })
				.all();
			return rows.map((row) => row.appUserId);
		},

		dueDigests(now: string, limit: number) {
			return database
				.select({
					appUserId: notificationSchedules.appUserId,
					nextDigestAt: notificationSchedules.nextDigestAt,
					lastDigestDate: notificationSchedules.lastDigestDate,
					digestTime: userSettings.digestTime,
					timeZone: userSettings.timeZone,
				})
				.from(notificationSchedules)
				.innerJoin(
					userSettings,
					eq(userSettings.appUserId, notificationSchedules.appUserId),
				)
				.where(
					and(
						eq(userSettings.paperNotifications, "digest"),
						isNotNull(userSettings.timeZone),
						lte(notificationSchedules.nextDigestAt, now),
					),
				)
				.orderBy(notificationSchedules.nextDigestAt)
				.limit(limit)
				.all();
		},

		async digestContents(appUserIds: string[], through: string) {
			const contents = new Map<
				string,
				{ total: number; latestEdition: string | null }
			>();
			for (const ids of chunks(appUserIds, IDS_PER_QUERY)) {
				const rows = await database
					.select({
						appUserId: notificationSchedules.appUserId,
						total: count(hfDailyPaperEntries.id),
						latestEdition: max(hfDailyPaperEntries.editionDate),
					})
					.from(notificationSchedules)
					.leftJoin(
						hfDailyPaperEntries,
						and(
							gt(
								hfDailyPaperEntries.createdAt,
								notificationSchedules.digestCursor,
							),
							lte(hfDailyPaperEntries.createdAt, through),
						),
					)
					.where(inArray(notificationSchedules.appUserId, ids))
					.groupBy(notificationSchedules.appUserId)
					.all();
				for (const { appUserId, total, latestEdition } of rows)
					contents.set(appUserId, { total, latestEdition });
			}
			return contents;
		},

		digestStatements({
			appUserId,
			dueAt,
			nextDigestAt,
			digest,
		}: {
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
		}) {
			const stillDue = and(
				eq(notificationSchedules.appUserId, appUserId),
				eq(notificationSchedules.nextDigestAt, dueAt),
			);
			if (!digest)
				return [
					database
						.update(notificationSchedules)
						.set({ nextDigestAt })
						.where(stillDue),
				];

			const inserted = sql`EXISTS (SELECT 1 FROM "notifications" WHERE "id" = ${digest.id})`;
			return [
				insertNotifications(sql`
					SELECT ${digest.id}, "appUserId", 'daily_digest', ${digest.dedupeKey}, ${digest.editionDate}, ${digest.paperCount}, ${digest.createdAt}, NULL, NULL
					FROM "notification_schedules"
					WHERE "appUserId" = ${appUserId} AND "nextDigestAt" = ${dueAt}
				`),
				database
					.update(notificationSchedules)
					.set({
						nextDigestAt,
						lastDigestDate: sql`CASE WHEN ${inserted} THEN ${digest.localDate} ELSE "lastDigestDate" END`,
						digestCursor: sql`CASE WHEN ${inserted} THEN ${digest.windowEnd} ELSE "digestCursor" END`,
					})
					.where(stillDue),
			];
		},

		postponeDigest(appUserId: string, dueAt: string, until: string) {
			return database
				.update(notificationSchedules)
				.set({ nextDigestAt: until })
				.where(
					and(
						eq(notificationSchedules.appUserId, appUserId),
						eq(notificationSchedules.nextDigestAt, dueAt),
					),
				);
		},

		async completeDigests(statements: BatchItem<"sqlite">[]) {
			const [first, ...rest] = statements;
			if (first) await database.batch([first, ...rest]);
		},

		async existingNotificationIds(ids: string[]): Promise<Set<string>> {
			const found = new Set<string>();
			for (const batch of chunks(ids, IDS_PER_QUERY)) {
				const rows = await database
					.select({ id: notifications.id })
					.from(notifications)
					.where(inArray(notifications.id, batch))
					.all();
				for (const row of rows) found.add(row.id);
			}
			return found;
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
