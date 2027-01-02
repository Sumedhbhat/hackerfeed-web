import type { ViewedStoryRecord } from "@hackerfeed/entity-state/hacker-news";

type Change =
	| { type: "save"; story: ViewedStoryRecord }
	| { type: "remove"; id: number }
	| { type: "clear" };

export type SavedStoriesWrite = Change & { key: number; stored: boolean };

export type SavedStories = {
	/** What the server holds, as far as its answers have shown. */
	confirmed: ViewedStoryRecord[];
	/** Changes on screen that `confirmed` doesn't include yet, oldest first. */
	writes: SavedStoriesWrite[];
};

let nextKey = 0;

export const createWrite = (change: Change): SavedStoriesWrite => ({
	...change,
	key: nextKey++,
	stored: false,
});

function apply(stories: ViewedStoryRecord[], write: SavedStoriesWrite) {
	switch (write.type) {
		case "save":
			return [
				write.story,
				...stories.filter((story) => story.id !== write.story.id),
			];
		case "remove":
			return stories.filter((story) => story.id !== write.id);
		case "clear":
			return [];
	}
}

export const shownStories = ({ confirmed, writes }: SavedStories) =>
	writes.reduce(apply, confirmed);

/** Stored writes join `confirmed` in the order they were made, so a slow one never reorders the list. */
function confirmStored({ confirmed, writes }: SavedStories): SavedStories {
	const waiting = writes.findIndex((write) => !write.stored);
	const stored = waiting === -1 ? writes : writes.slice(0, waiting);
	return {
		confirmed: stored.reduce(apply, confirmed),
		writes: writes.slice(stored.length),
	};
}

export const settleWrite = (
	{ confirmed, writes }: SavedStories,
	key: number,
	stored: boolean,
): SavedStories =>
	confirmStored({
		confirmed,
		writes: stored
			? writes.map((write) =>
					write.key === key ? { ...write, stored } : write,
				)
			: writes.filter((write) => write.key !== key),
	});

export const markViewed = (
	{ confirmed, writes }: SavedStories,
	id: number,
	lastViewedAt: Date,
): SavedStories => {
	const mark = (story: ViewedStoryRecord) =>
		story.id === id &&
		!(story.lastViewedAt && story.lastViewedAt >= lastViewedAt)
			? { ...story, lastViewedAt }
			: story;
	return {
		confirmed: confirmed.map(mark),
		writes: writes.map((write) =>
			write.type === "save" ? { ...write, story: mark(write.story) } : write,
		),
	};
};
