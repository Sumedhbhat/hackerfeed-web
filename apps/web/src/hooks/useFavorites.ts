import type { ViewedStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { reportError } from "@hackerfeed/error-policy";
import { useStore } from "@tanstack/react-store";
import { Store } from "@tanstack/store";
import { useEffect } from "react";
import {
	clearAllFavorites,
	favoritesStore,
	toggleFavorite,
} from "#/lib/favorites-store";
import { getApiClient } from "#/lib/rpc/client";
import {
	createWrite,
	markViewed,
	type SavedStories,
	type SavedStoriesWrite,
	settleWrite,
	shownStories,
} from "#/lib/saved-stories";
import { useAuthSession } from "./useAuthSession";

export type UseFavoritesReturn = {
	count: number;
	/** False while a signed-in reader's saved stories are still loading. */
	ready: boolean;
	isFavorited: (id: number) => boolean;
	/** Resolves false when the change could not be stored and was rolled back. */
	toggleFavorite: (story: ViewedStoryRecord) => Promise<boolean>;
	/** Most recent first. */
	getFavorites: () => ViewedStoryRecord[];
	clearAllFavorites: () => void;
};

type BackendFavoritesState = {
	saved: SavedStories | null;
	items: ViewedStoryRecord[] | null;
	userId: string | null;
	/** Set only once the server list has loaded, never by an optimistic write. */
	loadedUserId: string | null;
};

const SIGNED_OUT: BackendFavoritesState = {
	saved: null,
	items: null,
	userId: null,
	loadedUserId: null,
};

const backendFavoritesStore = new Store<BackendFavoritesState>(SIGNED_OUT);

function updateSaved(change: (saved: SavedStories) => SavedStories) {
	backendFavoritesStore.setState((state) => {
		if (!state.saved) return state;
		const saved = change(state.saved);
		return { ...state, saved, items: shownStories(saved) };
	});
}

const isWaiting = (key: number) =>
	backendFavoritesStore.state.saved?.writes.some((write) => write.key === key);

let loadingUserId: string | null = null;

const pendingWrites = new Map<number, Promise<boolean>>();
let pendingClear: Promise<boolean> | undefined;

async function loadLastViewed(hnStoryId: number) {
	const [view] = await getApiClient().views.storiesLastViewed({
		hnStoryIds: [hnStoryId],
	});
	if (view) markFavoriteViewed(hnStoryId, view.lastViewedAt);
}

export function markFavoriteViewed(hnStoryId: number, lastViewedAt: Date) {
	updateSaved((saved) => markViewed(saved, hnStoryId, lastViewedAt));
}

export function useFavorites(): UseFavoritesReturn {
	const { user } = useAuthSession();
	const items = useStore(favoritesStore, (state) => state.items);
	const backendFavorites = useStore(backendFavoritesStore, (state) => state);
	const workosUserId = user?.id;
	const activeFavorites =
		backendFavorites.userId === workosUserId && backendFavorites.items
			? backendFavorites.items
			: Array.from(items.values()).reverse();

	useEffect(() => {
		if (!workosUserId) {
			if (
				backendFavoritesStore.state.items !== null ||
				backendFavoritesStore.state.userId !== null
			) {
				backendFavoritesStore.setState(() => SIGNED_OUT);
			}
			return;
		}

		if (
			backendFavoritesStore.state.userId === workosUserId ||
			loadingUserId === workosUserId
		) {
			return;
		}

		let isCurrent = true;
		loadingUserId = workosUserId;
		const authenticatedUserId = workosUserId;

		async function loadBackendFavorites() {
			try {
				const stories = await getApiClient().favorites.list();

				if (isCurrent) {
					backendFavoritesStore.setState((state) => {
						const saved = {
							confirmed: stories,
							writes:
								state.userId === authenticatedUserId
									? (state.saved?.writes ?? [])
									: [],
						};
						return {
							saved,
							items: shownStories(saved),
							userId: authenticatedUserId,
							loadedUserId: authenticatedUserId,
						};
					});
				}
			} catch (error) {
				reportError("Database favorites load failed", error, {
					action: "load",
					message: "Sorry, we couldn't load your saved stories.",
					workosUserId: authenticatedUserId,
				});
			} finally {
				if (loadingUserId === authenticatedUserId) {
					loadingUserId = null;
				}
			}
		}

		void loadBackendFavorites();

		return () => {
			isCurrent = false;
		};
	}, [workosUserId]);

	function isFavorited(id: number): boolean {
		return activeFavorites.some((story) => story.id === id);
	}

	function show(write: SavedStoriesWrite, userId: string) {
		if (backendFavoritesStore.state.userId !== userId)
			backendFavoritesStore.setState(() => ({
				saved: { confirmed: activeFavorites, writes: [] },
				items: activeFavorites,
				userId,
				loadedUserId: null,
			}));
		updateSaved((saved) => ({ ...saved, writes: [...saved.writes, write] }));
	}

	async function store(
		write: SavedStoriesWrite,
		send: () => Promise<unknown>,
		onError: (error: unknown) => void,
	): Promise<boolean> {
		if (!isWaiting(write.key)) return false;
		try {
			await send();
			updateSaved((saved) => settleWrite(saved, write.key, true));
			return true;
		} catch (error) {
			updateSaved((saved) => settleWrite(saved, write.key, false));
			onError(error);
			return false;
		}
	}

	function toggleActiveFavorite(story: ViewedStoryRecord): Promise<boolean> {
		if (!workosUserId) {
			toggleFavorite(story);
			return Promise.resolve(true);
		}

		const wasFavorited = isFavorited(story.id);
		const change = createWrite(
			wasFavorited ? { type: "remove", id: story.id } : { type: "save", story },
		);
		show(change, workosUserId);

		const persist = () =>
			store(
				change,
				async () => {
					const client = getApiClient();
					if (wasFavorited) {
						await client.favorites.remove({ hnStoryId: story.id });
						return;
					}
					await client.favorites.add(story);
					if (!story.lastViewedAt) {
						void loadLastViewed(story.id).catch(() => undefined);
					}
				},
				(error) =>
					reportError("Database favorite mutation failed", error, {
						action: wasFavorited ? "remove" : "save",
						message: wasFavorited
							? "Sorry, we couldn't remove this story from your favorites."
							: "Sorry, we couldn't save this story to your favorites.",
						hnStoryId: story.id,
						workosUserId,
					}),
			);

		const pending = pendingWrites.get(story.id) ?? pendingClear;
		const write = pending ? pending.then(persist) : persist();
		pendingWrites.set(story.id, write);
		void write.finally(() => {
			if (pendingWrites.get(story.id) === write) pendingWrites.delete(story.id);
		});
		return write;
	}

	function clearActiveFavorites(): void {
		if (!workosUserId) {
			clearAllFavorites();
			return;
		}

		const change = createWrite({ type: "clear" });
		show(change, workosUserId);

		const persist = () =>
			store(
				change,
				() => getApiClient().favorites.clear(),
				(error) =>
					reportError("Database favorites clear failed", error, {
						action: "remove",
						message: "Sorry, we couldn't clear your favorites.",
						workosUserId,
					}),
			);

		const earlier = [...pendingWrites.values()];
		if (pendingClear) earlier.push(pendingClear);
		pendingWrites.clear();
		const clear =
			earlier.length > 0 ? Promise.all(earlier).then(persist) : persist();
		pendingClear = clear;
		void clear.finally(() => {
			if (pendingClear === clear) pendingClear = undefined;
		});
	}

	return {
		count: activeFavorites.length,
		ready: !workosUserId || backendFavorites.loadedUserId === workosUserId,
		isFavorited,
		toggleFavorite: toggleActiveFavorite,
		getFavorites: () => activeFavorites,
		clearAllFavorites: clearActiveFavorites,
	};
}
