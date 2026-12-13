import type {
	HackerNewsCommentRecord,
	HackerNewsStoryRecord,
} from "@hackerfeed/entity-state/hacker-news";
import {
	bestStories,
	type HnThread,
	newStories,
	topStories,
} from "./entities/hn-stories";

const feedThreads = { top: topStories, new: newStories, best: bestStories };

export const threads: HnThread[] = [
	...new Set(Object.values(feedThreads).flat()),
];

/** Served as the normalized records; the app's normalization leaves them as they are. */
export const items: (HackerNewsStoryRecord | HackerNewsCommentRecord)[] =
	threads.flatMap(({ story, comments }) => [story, ...comments]);

export const feeds: Record<string, number[]> = Object.fromEntries(
	Object.entries(feedThreads).map(([feed, list]) => [
		feed,
		list.map(({ story }) => story.id),
	]),
);
