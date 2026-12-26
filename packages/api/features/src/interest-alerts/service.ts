import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type {
	AlertedStory,
	AlertFeedback,
	AlertSettings,
	InterestOverview,
	InterestTopic,
	UpdateAlertSettingsInput,
} from "@hackerfeed/entity-state/interest-alerts";
import type { interestAlerts } from "@hackerfeed/entity-state/tables";
import { parseActivityTimestamp } from "../activity/last-viewed";
import { InvalidInputError, NotFoundError } from "../errors";
import { isFeatureEnabled } from "../feature-flags/service";
import { suggestTopics, topicKey } from "./model/suggestions";
import { parseTopic } from "./model/topics";
import { createInterestAlertRepository } from "./repository";

const DAY_MS = 86_400_000;
export const SUGGESTION_WINDOW_DAYS = 90;
export const SUGGESTION_MIN_POINTS = 100;

export const interestAlertsEnabled = (workosUserId: string) =>
	isFeatureEnabled("interestAlerts", workosUserId);

const isoTimestamp = (value: string) =>
	parseActivityTimestamp(value).toISOString();

export function toAlertedStory(
	alert: typeof interestAlerts.$inferSelect,
): AlertedStory {
	return {
		alertId: alert.id,
		hnStoryId: alert.hnStoryId,
		title: alert.title,
		url: alert.url,
		points: alert.points,
		commentCount: alert.commentCount,
		postedAt: isoTimestamp(alert.postedAt),
		topic: alert.topic,
		openedAt: alert.openedAt ? isoTimestamp(alert.openedAt) : null,
		feedback: alert.feedback,
	};
}

export class InvalidTopicError extends InvalidInputError {
	constructor(label: string) {
		super(`"${label}" has no words to follow`);
		this.name = "InvalidTopicError";
	}
}

export class TopicNotFoundError extends NotFoundError {
	constructor(id: string) {
		super(`Topic ${id} was not found`);
		this.name = "TopicNotFoundError";
	}
}

export class AlertNotFoundError extends NotFoundError {
	constructor(id: string) {
		super(`Alert ${id} was not found`);
		this.name = "AlertNotFoundError";
	}
}

export function createInterestAlertService(
	database: DatabaseContext,
	now: () => Date = () => new Date(),
) {
	const repository = createInterestAlertRepository(database);
	const daysAgo = (days: number) => new Date(now().getTime() - days * DAY_MS);

	async function topicsWithStats(
		appUserId: string,
		topicRows?: Awaited<ReturnType<typeof repository.listTopics>>,
	): Promise<InterestTopic[]> {
		const [topics, stats] = await Promise.all([
			topicRows ?? repository.listTopics(appUserId),
			repository.alertStatsByTopic(appUserId, daysAgo(SUGGESTION_WINDOW_DAYS)),
		]);
		return topics.map((topic) => ({
			id: topic.id,
			label: topic.label,
			kind: topic.kind,
			status: topic.status,
			alertsSent: stats.get(topic.label)?.sent ?? 0,
			alertsOpened: stats.get(topic.label)?.opened ?? 0,
		}));
	}

	return {
		async overview(appUserId: string): Promise<InterestOverview> {
			const since = daysAgo(SUGGESTION_WINDOW_DAYS);
			const known = await repository.listTopics(appUserId);
			const [settings, topics, candidates, readIds, alerted] =
				await Promise.all([
					repository.getSettings(appUserId),
					topicsWithStats(appUserId, known),
					repository.listCandidates(since, SUGGESTION_MIN_POINTS),
					repository.engagedStoryIds(appUserId, since),
					repository.alertedSince(appUserId, since),
				]);
			const excluded = new Set(
				known.map((topic) => topicKey(topic.kind, topic.normalized)),
			);
			return {
				settings,
				topics,
				// Stories alerts put in front of the reader would only echo the topics already followed.
				suggestions: suggestTopics(
					candidates.filter((story) => !alerted.has(story.hnStoryId)),
					readIds,
					excluded,
				),
			};
		},

		async updateSettings(
			appUserId: string,
			changes: UpdateAlertSettingsInput,
		): Promise<AlertSettings> {
			await repository.updateSettings(appUserId, changes);
			return repository.getSettings(appUserId);
		},

		async saveTopic(
			appUserId: string,
			label: string,
			status: "followed" | "muted",
		): Promise<InterestTopic> {
			const topic = parseTopic(label);
			if (!topic) throw new InvalidTopicError(label);
			const shown = topic.kind === "site" ? topic.normalized : label.trim();
			const saved = await repository.saveTopic(appUserId, shown, topic, status);
			const [withStats] = (await topicsWithStats(appUserId)).filter(
				(candidate) => candidate.id === saved.id,
			);
			if (!withStats) throw new Error("Saved topic was not found");
			return withStats;
		},

		async removeTopic(appUserId: string, id: string): Promise<void> {
			if (!(await repository.removeTopic(appUserId, id))) {
				throw new TopicNotFoundError(id);
			}
		},

		async markOpened(appUserId: string, id: string): Promise<void> {
			if (!(await repository.markOpened(appUserId, id, now()))) {
				throw new AlertNotFoundError(id);
			}
		},

		async feedback(
			appUserId: string,
			id: string,
			feedback: AlertFeedback | null,
		): Promise<void> {
			if (!(await repository.setFeedback(appUserId, id, feedback))) {
				throw new AlertNotFoundError(id);
			}
		},
	};
}
