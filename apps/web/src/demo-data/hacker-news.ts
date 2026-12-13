import type { HnComment } from "./entities/hn-comments";
import {
	bestStories,
	type HnStory,
	type HnThread,
	newStories,
	topStories,
} from "./entities/hn-stories";

export type DemoItem = HnStory | HnComment;

const feedThreads = { top: topStories, new: newStories, best: bestStories };

export const threads: HnThread[] = [
	...new Set(Object.values(feedThreads).flat()),
];

export const items: DemoItem[] = threads.flatMap(({ story, comments }) => [
	story,
	...comments,
]);

export const feeds: Record<string, number[]> = Object.fromEntries(
	Object.entries(feedThreads).map(([feed, list]) => [
		feed,
		list.map(({ story }) => story.id),
	]),
);
