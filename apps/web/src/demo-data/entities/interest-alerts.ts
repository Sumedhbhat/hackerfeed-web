import type {
	interestAlertSettings,
	interestAlerts,
	interestCandidateStories,
	interestTopics,
} from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { threads } from "../hacker-news";
import { demoUser } from "./app-users";

export type InterestAlertSettings = typeof interestAlertSettings.$inferSelect;
export type InterestTopic = typeof interestTopics.$inferSelect;
export type InterestAlert = typeof interestAlerts.$inferSelect;
export type CandidateStory = typeof interestCandidateStories.$inferSelect;

export const candidateRows: CandidateStory[] = threads.map(({ story }) => ({
	hnStoryId: story.id,
	title: story.title ?? "",
	url: story.url,
	points: story.score,
	commentCount: story.descendants,
	postedAt: sqliteAt("06:00:00"),
	lastSeenAt: sqliteAt("09:00:00"),
}));

export const settingsRows: InterestAlertSettings[] = [
	{
		appUserId: demoUser.id,
		enabled: true,
		sensitivity: "focused",
		dailyLimit: 3,
		lastCheckedAt: sqliteAt("09:00:00"),
		updatedAt: sqliteAt("07:00:00"),
	},
];

let topicNumber = 1;

const topic = (
	label: string,
	kind: InterestTopic["kind"],
	normalized: string,
	status: InterestTopic["status"] = "followed",
): InterestTopic => ({
	id: `00000000-0000-4000-9000-${String(topicNumber++).padStart(12, "0")}`,
	appUserId: demoUser.id,
	label,
	kind,
	normalized,
	status,
	createdAt: sqliteAt("07:00:00"),
});

export const topicRows: InterestTopic[] = [
	topic("Firecracker", "term", "firecracker"),
	topic("agent memory", "term", "agent memory"),
	topic("kevinboone.me", "site", "kevinboone.me"),
	topic("google", "term", "google", "muted"),
];

const storyById = (hnStoryId: number) => {
	const thread = threads.find(({ story }) => story.id === hnStoryId);
	if (!thread) throw new Error(`No demo story ${hnStoryId}`);
	return thread.story;
};

export const createFrom = (
	hnStoryId: number,
	fields: Pick<InterestAlert, "topic" | "createdAt"> & Partial<InterestAlert>,
): InterestAlert => {
	const story = storyById(hnStoryId);
	return {
		id: `00000000-0000-4000-8000-${String(hnStoryId).padStart(12, "0")}`,
		appUserId: demoUser.id,
		hnStoryId,
		title: story.title ?? "",
		url: story.url,
		points: story.score,
		commentCount: story.descendants,
		postedAt: sqliteAt("06:00:00"),
		rule: "followed-topic-points-v1",
		openedAt: null,
		feedback: null,
		feedbackAt: null,
		...fields,
	};
};

export const rows: InterestAlert[] = [
	createFrom(160, {
		topic: "agent memory",
		points: 412,
		createdAt: sqliteAt("08:30:00"),
	}),
	createFrom(10, {
		topic: "Firecracker",
		points: 356,
		createdAt: sqliteAt("07:30:00"),
		openedAt: sqliteAt("07:50:00"),
		feedback: "useful",
		feedbackAt: sqliteAt("07:55:00"),
	}),
	createFrom(214, {
		topic: "kevinboone.me",
		points: 318,
		createdAt: sqliteAt("06:30:00"),
	}),
];
