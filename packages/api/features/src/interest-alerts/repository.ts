import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type {
	AlertFeedback,
	AlertSettings,
	UpdateAlertSettingsInput,
} from "@hackerfeed/entity-state/interest-alerts";
import {
	type ActivityAction,
	appUsers,
	interestAlertSettings,
	interestAlerts,
	interestCandidateStories,
	interestTopics,
	stories,
	storyViewedActions,
} from "@hackerfeed/entity-state/tables";
import { and, asc, count, eq, gt, gte, inArray, lt, sql } from "drizzle-orm";
import { readerActivityEvents } from "../activity/events";
import { parseActivityTimestamp } from "../activity/last-viewed";
import type { AlertDecision, RecentStory } from "./model/policy";
import type { CandidateStory } from "./model/suggestions";
import type { ParsedTopic } from "./model/topics";

const D1_ROWS_PER_INSERT = 12;
const ALERT_ROWS_PER_INSERT = 7;
const ENGAGED_ACTIONS = [
	...storyViewedActions,
	"story.chat_opened",
	"story.favorited",
] as const satisfies ActivityAction[];

export function toDbTimestamp(date: Date): string {
	return date.toISOString().slice(0, 19).replace("T", " ");
}

const parseTimestamp = parseActivityTimestamp;

const DEFAULT_SETTINGS: AlertSettings = {
	enabled: false,
	sensitivity: "focused",
	dailyLimit: 3,
	lastCheckedAt: null,
};

function chunks<T>(items: T[], size: number): T[][] {
	const result: T[][] = [];
	for (let index = 0; index < items.length; index += size) {
		result.push(items.slice(index, index + size));
	}
	return result;
}

/** The only writer of the interest alert tables. */
export function createInterestAlertRepository(database: DatabaseContext) {
	return {
		async upsertCandidates(candidates: RecentStory[], now: Date) {
			const seenAt = toDbTimestamp(now);
			const statements = chunks(candidates, D1_ROWS_PER_INSERT).map((batch) =>
				database
					.insert(interestCandidateStories)
					.values(
						batch.map((story) => ({
							hnStoryId: story.hnStoryId,
							title: story.title ?? "",
							url: story.url,
							points: story.points,
							commentCount: story.commentCount,
							postedAt: toDbTimestamp(story.postedAt),
							lastSeenAt: seenAt,
						})),
					)
					.onConflictDoUpdate({
						target: interestCandidateStories.hnStoryId,
						set: {
							title: sql`excluded.title`,
							url: sql`excluded.url`,
							points: sql`excluded.points`,
							commentCount: sql`excluded.commentCount`,
							lastSeenAt: sql`excluded.lastSeenAt`,
						},
					}),
			);
			const [first, ...rest] = statements;
			if (first) await database.batch([first, ...rest]);
		},

		async oldestCandidatePostedAt(): Promise<Date | null> {
			const [row] = await database
				.select({ postedAt: interestCandidateStories.postedAt })
				.from(interestCandidateStories)
				.orderBy(asc(interestCandidateStories.postedAt))
				.limit(1)
				.all();
			return row ? parseTimestamp(row.postedAt) : null;
		},

		async pruneCandidates(before: Date) {
			await database
				.delete(interestCandidateStories)
				.where(lt(interestCandidateStories.postedAt, toDbTimestamp(before)))
				.run();
		},

		async listCandidates(
			since: Date,
			minPoints: number,
		): Promise<CandidateStory[]> {
			return database
				.select({
					hnStoryId: interestCandidateStories.hnStoryId,
					title: interestCandidateStories.title,
					url: interestCandidateStories.url,
				})
				.from(interestCandidateStories)
				.where(
					and(
						gte(interestCandidateStories.postedAt, toDbTimestamp(since)),
						gte(interestCandidateStories.points, minPoints),
					),
				)
				.all();
		},

		/** Hacker News IDs of stories the reader opened, discussed, chatted about or saved since `since`. */
		async engagedStoryIds(
			appUserId: string,
			since: Date,
		): Promise<Set<number>> {
			const events = readerActivityEvents(database, appUserId);
			const rows = await database
				.with(events)
				.selectDistinct({ hnStoryId: stories.hnStoryId })
				.from(events)
				.innerJoin(stories, eq(stories.id, events.storyId))
				.where(
					and(
						inArray(events.action, ENGAGED_ACTIONS),
						gte(events.occurredAt, toDbTimestamp(since)),
					),
				)
				.all();
			return new Set(rows.map((row) => row.hnStoryId));
		},

		async getSettings(appUserId: string): Promise<AlertSettings> {
			const [row] = await database
				.select()
				.from(interestAlertSettings)
				.where(eq(interestAlertSettings.appUserId, appUserId))
				.limit(1)
				.all();
			if (!row) return DEFAULT_SETTINGS;
			return {
				enabled: row.enabled,
				sensitivity: row.sensitivity,
				dailyLimit: row.dailyLimit,
				lastCheckedAt: row.lastCheckedAt
					? parseTimestamp(row.lastCheckedAt)
					: null,
			};
		},

		async updateSettings(appUserId: string, changes: UpdateAlertSettingsInput) {
			const now = sql`CURRENT_TIMESTAMP`;
			await database
				.insert(interestAlertSettings)
				.values({ appUserId, ...changes })
				.onConflictDoUpdate({
					target: interestAlertSettings.appUserId,
					set: { ...changes, updatedAt: now },
				})
				.run();
		},

		async markChecked(appUserId: string, now: Date) {
			await database
				.update(interestAlertSettings)
				.set({ lastCheckedAt: toDbTimestamp(now) })
				.where(eq(interestAlertSettings.appUserId, appUserId))
				.run();
		},

		/** Readers with alerts on, a page at a time in `appUserId` order. */
		async listEnabledReaders(afterAppUserId: string | null, limit: number) {
			return database
				.select({
					appUserId: interestAlertSettings.appUserId,
					workosUserId: appUsers.workosUserId,
					sensitivity: interestAlertSettings.sensitivity,
					dailyLimit: interestAlertSettings.dailyLimit,
				})
				.from(interestAlertSettings)
				.innerJoin(appUsers, eq(appUsers.id, interestAlertSettings.appUserId))
				.where(
					and(
						eq(interestAlertSettings.enabled, true),
						afterAppUserId === null
							? undefined
							: gt(interestAlertSettings.appUserId, afterAppUserId),
					),
				)
				.orderBy(asc(interestAlertSettings.appUserId))
				.limit(limit)
				.all();
		},

		async listTopics(appUserId: string) {
			return database
				.select()
				.from(interestTopics)
				.where(eq(interestTopics.appUserId, appUserId))
				.orderBy(asc(interestTopics.createdAt), asc(interestTopics.id))
				.all();
		},

		async saveTopic(
			appUserId: string,
			label: string,
			topic: ParsedTopic,
			status: "followed" | "muted",
		) {
			const [row] = await database
				.insert(interestTopics)
				.values({ appUserId, label, ...topic, status })
				.onConflictDoUpdate({
					target: [
						interestTopics.appUserId,
						interestTopics.kind,
						interestTopics.normalized,
					],
					set: { status },
				})
				.returning()
				.all();
			if (!row) throw new Error("D1 interest topic upsert failed");
			return row;
		},

		async removeTopic(appUserId: string, id: string): Promise<boolean> {
			const rows = await database
				.delete(interestTopics)
				.where(
					and(
						eq(interestTopics.appUserId, appUserId),
						eq(interestTopics.id, id),
					),
				)
				.returning({ id: interestTopics.id })
				.all();
			return rows.length > 0;
		},

		async alertStatsByTopic(appUserId: string, since: Date) {
			const rows = await database
				.select({
					topic: interestAlerts.topic,
					sent: count(),
					opened: count(interestAlerts.openedAt),
				})
				.from(interestAlerts)
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						gte(interestAlerts.createdAt, toDbTimestamp(since)),
					),
				)
				.groupBy(interestAlerts.topic)
				.all();
			return new Map(rows.map(({ topic, ...stats }) => [topic, stats]));
		},

		/** Hacker News IDs of every story the reader was alerted about since `since`. */
		async alertedSince(appUserId: string, since: Date): Promise<Set<number>> {
			const rows = await database
				.select({ hnStoryId: interestAlerts.hnStoryId })
				.from(interestAlerts)
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						gte(interestAlerts.createdAt, toDbTimestamp(since)),
					),
				)
				.all();
			return new Set(rows.map((row) => row.hnStoryId));
		},

		/** How many alerts per topic the reader marked Not for me since `since`. */
		async rejectedTopicCounts(
			appUserId: string,
			since: Date,
		): Promise<Map<string, number>> {
			const rows = await database
				.select({ topic: interestAlerts.topic, total: count() })
				.from(interestAlerts)
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						eq(interestAlerts.feedback, "not_interested"),
						gte(interestAlerts.createdAt, toDbTimestamp(since)),
					),
				)
				.groupBy(interestAlerts.topic)
				.all();
			return new Map(rows.map((row) => [row.topic, row.total]));
		},

		async markOpened(
			appUserId: string,
			id: string,
			now: Date,
		): Promise<boolean> {
			const rows = await database
				.update(interestAlerts)
				.set({
					openedAt: sql`coalesce(${interestAlerts.openedAt}, ${toDbTimestamp(now)})`,
				})
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						eq(interestAlerts.id, id),
					),
				)
				.returning({ id: interestAlerts.id })
				.all();
			return rows.length > 0;
		},

		async countSentSince(appUserId: string, since: Date): Promise<number> {
			const [row] = await database
				.select({ total: count() })
				.from(interestAlerts)
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						gte(interestAlerts.createdAt, toDbTimestamp(since)),
					),
				)
				.all();
			return row?.total ?? 0;
		},

		async alertedStoryIds(
			appUserId: string,
			hnStoryIds: number[],
		): Promise<Set<number>> {
			const found = new Set<number>();
			for (const batch of chunks(hnStoryIds, 90)) {
				const rows = await database
					.select({ hnStoryId: interestAlerts.hnStoryId })
					.from(interestAlerts)
					.where(
						and(
							eq(interestAlerts.appUserId, appUserId),
							inArray(interestAlerts.hnStoryId, batch),
						),
					)
					.all();
				for (const row of rows) found.add(row.hnStoryId);
			}
			return found;
		},

		async insertAlerts(
			appUserId: string,
			decisions: AlertDecision[],
			rule: string,
			now: Date,
		) {
			const statements = chunks(decisions, ALERT_ROWS_PER_INSERT).map((batch) =>
				database
					.insert(interestAlerts)
					.values(
						batch.map(({ story, topic }) => ({
							appUserId,
							hnStoryId: story.hnStoryId,
							title: story.title ?? "",
							url: story.url,
							points: story.points,
							commentCount: story.commentCount,
							postedAt: toDbTimestamp(story.postedAt),
							topic: topic.label,
							rule,
							createdAt: toDbTimestamp(now),
						})),
					)
					.onConflictDoNothing({
						target: [interestAlerts.appUserId, interestAlerts.hnStoryId],
					}),
			);
			const [first, ...rest] = statements;
			if (first) await database.batch([first, ...rest]);
		},

		async setFeedback(
			appUserId: string,
			id: string,
			feedback: AlertFeedback | null,
		): Promise<boolean> {
			const rows = await database
				.update(interestAlerts)
				.set({ feedback })
				.where(
					and(
						eq(interestAlerts.appUserId, appUserId),
						eq(interestAlerts.id, id),
					),
				)
				.returning({ id: interestAlerts.id })
				.all();
			return rows.length > 0;
		},
	};
}

export type InterestAlertRepository = ReturnType<
	typeof createInterestAlertRepository
>;
