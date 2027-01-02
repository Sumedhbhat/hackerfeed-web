import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { SwipeDirection } from "@hackerfeed/ui/molecules/SwipeDeck";
import { useStore } from "@tanstack/react-store";
import { Store } from "@tanstack/store";
import { useState } from "react";
import type { HackerNewsFeedKey } from "#/lib/hacker-news/queries";
import { historyEntryKey } from "#/lib/history-entry";

export type HandledStory = {
	story: HackerNewsStoryRecord;
	direction: SwipeDirection;
	savedHere: boolean;
};

const histories = new Map<string, Store<HandledStory[]>>();

function historyOf(feed: HackerNewsFeedKey) {
	const entry = historyEntryKey();
	if (!entry) return new Store<HandledStory[]>([]);
	const key = `${entry}:${feed}`;
	const history = histories.get(key) ?? new Store<HandledStory[]>([]);
	histories.set(key, history);
	return history;
}

/** Kept outside the component, so a save that fails after the deck closes still puts its card back. */
export function useDeckHistory(feed: HackerNewsFeedKey) {
	const [history] = useState(() => historyOf(feed));
	const handled = useStore(history, (state) => state);
	const setHandled = (change: (handled: HandledStory[]) => HandledStory[]) =>
		history.setState(change);
	return [handled, setHandled] as const;
}
