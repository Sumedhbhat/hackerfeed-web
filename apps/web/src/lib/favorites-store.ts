import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { Store } from "@tanstack/store";

const STORAGE_KEY = "hackerfeed:favorites";

function loadFromStorage(): Map<number, HackerNewsStoryRecord> {
	if (typeof window === "undefined") return new Map();
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return new Map();
		const entries = JSON.parse(raw) as Array<[number, HackerNewsStoryRecord]>;
		return new Map(entries);
	} catch {
		return new Map();
	}
}

function saveToStorage(map: Map<number, HackerNewsStoryRecord>): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify(Array.from(map.entries())),
		);
	} catch {
		// Quota exceeded or private-browsing restriction — silently ignore.
	}
}

export type FavoritesState = {
	items: Map<number, HackerNewsStoryRecord>;
};

export const favoritesStore = new Store<FavoritesState>({
	items: loadFromStorage(),
});

favoritesStore.subscribe(() => {
	saveToStorage(favoritesStore.state.items);
});

export function toggleFavorite(story: HackerNewsStoryRecord): void {
	favoritesStore.setState((prev) => {
		const next = new Map(prev.items);
		if (next.has(story.id)) {
			next.delete(story.id);
		} else {
			next.set(story.id, story);
		}
		return { items: next };
	});
}

export function isFavorited(storyId: number): boolean {
	return favoritesStore.state.items.has(storyId);
}

export function getFavorites(): HackerNewsStoryRecord[] {
	return Array.from(favoritesStore.state.items.values()).reverse();
}

export function clearAllFavorites(): void {
	favoritesStore.setState(() => ({ items: new Map() }));
}
