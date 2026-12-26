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
	items: ViewedStoryRecord[] | null;
	userId: string | null;
	/** Set only once the server list has loaded, never by an optimistic write. */
	loadedUserId: string | null;
};

const backendFavoritesStore = new Store<BackendFavoritesState>({
	items: null,
	userId: null,
	loadedUserId: null,
});

let loadingUserId: string | null = null;

const pendingWrites = new Map<number, Promise<boolean>>();

async function loadLastViewed(hnStoryId: number) {
	const [view] = await getApiClient().views.storiesLastViewed({
		hnStoryIds: [hnStoryId],
	});
	if (view) markFavoriteViewed(hnStoryId, view.lastViewedAt);
}

export function markFavoriteViewed(hnStoryId: number, lastViewedAt: Date) {
	backendFavoritesStore.setState((state) => ({
		...state,
		items:
			state.items?.map((story) =>
				story.id === hnStoryId &&
				!(story.lastViewedAt && story.lastViewedAt >= lastViewedAt)
					? { ...story, lastViewedAt }
					: story,
			) ?? null,
	}));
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
				backendFavoritesStore.setState(() => ({
					items: null,
					userId: null,
					loadedUserId: null,
				}));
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
					backendFavoritesStore.setState(() => ({
						items: stories,
						userId: authenticatedUserId,
						loadedUserId: authenticatedUserId,
					}));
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

	function toggleActiveFavorite(story: ViewedStoryRecord): Promise<boolean> {
		if (!workosUserId) {
			toggleFavorite(story);
			return Promise.resolve(true);
		}

		const authenticatedUserId = workosUserId;
		const wasFavorited = isFavorited(story.id);
		const withoutStory = (items: ViewedStoryRecord[]) =>
			items.filter((favorite) => favorite.id !== story.id);

		backendFavoritesStore.setState((state) => ({
			...state,
			items: wasFavorited
				? withoutStory(activeFavorites)
				: [story, ...activeFavorites],
			userId: authenticatedUserId,
		}));

		async function persistFavoriteChange(): Promise<boolean> {
			try {
				const client = getApiClient();

				if (wasFavorited) {
					await client.favorites.remove({ hnStoryId: story.id });
				} else {
					await client.favorites.add(story);
					if (!story.lastViewedAt) {
						void loadLastViewed(story.id).catch(() => undefined);
					}
				}
				return true;
			} catch (error) {
				backendFavoritesStore.setState((state) => ({
					...state,
					items: state.items
						? wasFavorited
							? [story, ...withoutStory(state.items)]
							: withoutStory(state.items)
						: null,
				}));
				reportError("Database favorite mutation failed", error, {
					action: wasFavorited ? "remove" : "save",
					message: wasFavorited
						? "Sorry, we couldn't remove this story from your favorites."
						: "Sorry, we couldn't save this story to your favorites.",
					hnStoryId: story.id,
					workosUserId: authenticatedUserId,
				});
				return false;
			}
		}

		const pending = pendingWrites.get(story.id);
		const write = pending
			? pending.then(persistFavoriteChange)
			: persistFavoriteChange();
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

		const authenticatedUserId = workosUserId;
		const previousBackendFavorites = activeFavorites;
		backendFavoritesStore.setState((state) => ({
			...state,
			items: [],
			userId: authenticatedUserId,
		}));

		async function persistClearFavorites() {
			try {
				await getApiClient().favorites.clear();
			} catch (error) {
				backendFavoritesStore.setState((state) => ({
					...state,
					items: previousBackendFavorites,
					userId: authenticatedUserId,
				}));
				reportError("Database favorites clear failed", error, {
					action: "remove",
					message: "Sorry, we couldn't clear your favorites.",
					workosUserId: authenticatedUserId,
				});
			}
		}

		void persistClearFavorites();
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
