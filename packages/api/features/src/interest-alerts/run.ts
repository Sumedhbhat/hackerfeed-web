import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { SENSITIVITY_MIN_POINTS } from "@hackerfeed/entity-state/interest-alerts";
import { logger } from "@hackerfeed/runtime/logger";
import { fetchStoriesPosted } from "./client";
import {
	chooseAlerts,
	type FollowedTopic,
	FRESH_FOR_MS,
	type RecentStory,
	RULE_VERSION,
} from "./model/policy";
import { createInterestAlertRepository } from "./repository";
import { interestAlertsEnabled, SUGGESTION_WINDOW_DAYS } from "./service";

const DAY_MS = 86_400_000;
/** A topic pauses after this many Not for me in `REJECTION_WINDOW_DAYS`. */
export const REJECTIONS_TO_PAUSE = 2;
const REJECTION_WINDOW_DAYS = 14;
const READERS_PER_PAGE = 100;

type RunOptions = {
	now?: () => Date;
	fetchStories?: (from: Date, to: Date) => Promise<RecentStory[]>;
	isEnabled?: (workosUserId: string) => boolean;
};

export type InterestAlertsRunResult = {
	candidates: number;
	backfilledDay: string | null;
	readers: number;
	alertsSent: number;
	failedReaders: number;
};

/**
 * The alerts job, every 30 minutes: record the last day's popular Hacker News
 * stories (and one more past day, until 90 days are kept for suggestions),
 * then alert each reader with alerts on about fresh stories on topics they
 * follow. One reader's failure is logged and doesn't stop the others.
 */
export async function runInterestAlerts(
	database: DatabaseContext,
	options: RunOptions = {},
): Promise<InterestAlertsRunResult> {
	const now = (options.now ?? (() => new Date()))();
	const fetchStories = options.fetchStories ?? fetchStoriesPosted;
	const isEnabled = options.isEnabled ?? interestAlertsEnabled;
	const repository = createInterestAlertRepository(database);

	const fresh = await fetchStories(new Date(now.getTime() - FRESH_FOR_MS), now);
	await repository.upsertCandidates(fresh, now);

	const keepFrom = new Date(now.getTime() - SUGGESTION_WINDOW_DAYS * DAY_MS);
	let backfilledDay: string | null = null;
	try {
		backfilledDay = await backfillOneDay(keepFrom);
		await repository.pruneCandidates(keepFrom);
	} catch (error) {
		logger.error("Interest alerts backfill failed; alerting anyway", {
			error,
		});
	}

	const result: InterestAlertsRunResult = {
		candidates: fresh.length,
		backfilledDay,
		readers: 0,
		alertsSent: 0,
		failedReaders: 0,
	};
	const freshIds = fresh.map((story) => story.hnStoryId);
	let after: string | null = null;
	for (;;) {
		const readers = await repository.listEnabledReaders(
			after,
			READERS_PER_PAGE,
		);
		for (const reader of readers) {
			if (!isEnabled(reader.workosUserId)) continue;
			result.readers++;
			try {
				result.alertsSent += await alertReader(reader);
			} catch (error) {
				result.failedReaders++;
				logger.error("Interest alerts failed for a reader", { error });
			}
		}
		if (readers.length < READERS_PER_PAGE) break;
		after = readers.at(-1)?.appUserId ?? null;
	}

	logger.info("Interest alerts run finished", { ...result });
	return result;

	/** Fills the UTC day before the oldest kept story, until 90 days are kept. */
	async function backfillOneDay(keepFrom: Date): Promise<string | null> {
		const oldest = (await repository.oldestCandidatePostedAt()) ?? now;
		const dayStart = Date.UTC(
			oldest.getUTCFullYear(),
			oldest.getUTCMonth(),
			oldest.getUTCDate(),
		);
		const from = new Date(dayStart - DAY_MS);
		if (from.getTime() < keepFrom.getTime()) return null;
		await repository.upsertCandidates(
			await fetchStories(from, new Date(dayStart)),
			now,
		);
		return from.toISOString().slice(0, 10);
	}

	async function alertReader(reader: {
		appUserId: string;
		sensitivity: keyof typeof SENSITIVITY_MIN_POINTS;
		dailyLimit: number;
	}): Promise<number> {
		const { appUserId } = reader;
		const topics = await repository.listTopics(appUserId);
		if (!topics.some((topic) => topic.status === "followed")) {
			await repository.markChecked(appUserId, now);
			return 0;
		}
		const [sentToday, alerted, engaged, rejected] = await Promise.all([
			repository.countSentSince(appUserId, new Date(now.getTime() - DAY_MS)),
			repository.alertedStoryIds(appUserId, freshIds),
			repository.engagedStoryIds(
				appUserId,
				new Date(now.getTime() - 2 * DAY_MS),
			),
			repository.rejectedTopicCounts(
				appUserId,
				new Date(now.getTime() - REJECTION_WINDOW_DAYS * DAY_MS),
			),
		]);
		const followed: FollowedTopic[] = topics
			.filter(
				(topic) =>
					topic.status === "followed" &&
					(rejected.get(topic.label) ?? 0) < REJECTIONS_TO_PAUSE,
			)
			.map(({ kind, normalized, label }) => ({ kind, normalized, label }));
		const mutedTopics = topics
			.filter((topic) => topic.status === "muted")
			.map(({ kind, normalized }) => ({ kind, normalized }));
		const decisions = chooseAlerts({
			stories: fresh,
			topics: followed,
			mutedTopics,
			minPoints: SENSITIVITY_MIN_POINTS[reader.sensitivity],
			remaining: reader.dailyLimit - sentToday,
			skipIds: new Set([...alerted, ...engaged]),
			now,
		});
		await repository.insertAlerts(appUserId, decisions, RULE_VERSION, now);
		await repository.markChecked(appUserId, now);
		return decisions.length;
	}
}
