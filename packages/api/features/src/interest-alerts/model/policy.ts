import type { CandidateStory } from "./suggestions";
import { matchesTopic, type ParsedTopic } from "./topics";

export const RULE_VERSION = "followed-topic-points-v1";
export const FRESH_FOR_MS = 24 * 60 * 60 * 1000;

export type RecentStory = CandidateStory & {
	points: number;
	commentCount: number;
	postedAt: Date;
};

export type FollowedTopic = ParsedTopic & { label: string };

export type AlertDecision = { story: RecentStory; topic: FollowedTopic };

export function chooseAlerts({
	stories,
	topics,
	mutedTopics = [],
	minPoints,
	remaining,
	skipIds,
	now,
}: {
	stories: RecentStory[];
	topics: FollowedTopic[];
	mutedTopics?: ParsedTopic[];
	minPoints: number;
	remaining: number;
	skipIds: ReadonlySet<number>;
	now: Date;
}): AlertDecision[] {
	if (remaining <= 0 || topics.length === 0) return [];
	const decisions: AlertDecision[] = [];
	const usedTopics = new Set<FollowedTopic>();
	const ranked = stories
		.filter(
			(story) =>
				story.points >= minPoints &&
				!skipIds.has(story.hnStoryId) &&
				!mutedTopics.some((muted) => matchesTopic(story, muted)) &&
				now.getTime() - story.postedAt.getTime() <= FRESH_FOR_MS,
		)
		.sort((left, right) => right.points - left.points);

	for (const story of ranked) {
		if (decisions.length >= remaining) break;
		const topic = topics.find(
			(candidate) =>
				!usedTopics.has(candidate) && matchesTopic(story, candidate),
		);
		if (!topic) continue;
		usedTopics.add(topic);
		decisions.push({ story, topic });
	}
	return decisions;
}
