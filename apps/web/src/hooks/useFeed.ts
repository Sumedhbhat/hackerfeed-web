import type { HackerNewsView } from "@hackerfeed/entity-state/feed";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useFeedSettings } from "#/hooks/useFeedSettings";
import { useHistoryEntryState } from "#/hooks/useHistoryEntryState";
import { useRssItems } from "#/hooks/useRssFeeds";
import { useStoriesLastViewed } from "#/hooks/useStoriesLastViewed";
import { newestFirst, newestStoryIds, postsWithin } from "#/lib/feed/timeline";
import {
	feedStoryIdsQueryOptions,
	PAGE_SIZE,
	storyQueryOptions,
} from "#/lib/hacker-news/queries";

/** Hacker News and the reader's RSS feeds as one list, newest first. */
export function useFeed() {
	const queryClient = useQueryClient();
	const { settings } = useFeedSettings();
	const view = settings.hackerNewsView;
	const [loadedCount, setLoadedCount] = useHistoryEntryState(
		"feed:loaded",
		PAGE_SIZE,
	);
	const [opened, setOpened] = useHistoryEntryState<{
		view: HackerNewsView;
		ids: number[];
	} | null>("feed:ids", null);

	const ranking = useQuery({
		...feedStoryIdsQueryOptions(view),
		enabled: settings.hackerNews,
	});
	const rss = useRssItems();

	// The list stays as it was opened; newer stories wait for the reader to ask.
	const latest = ranking.data;
	const isOpened = opened?.view === view;
	useEffect(() => {
		if (latest && !ranking.isFetching && !isOpened)
			setOpened({ view, ids: latest });
	}, [latest, ranking.isFetching, isOpened, view, setOpened]);

	const ids = settings.hackerNews
		? newestStoryIds(view, (isOpened ? opened.ids : latest) ?? [])
		: [];
	const newCount =
		isOpened && latest && ids.length > 0
			? newestStoryIds(view, latest).filter((id) => id > ids[0]).length
			: 0;

	const loadedIds = ids.slice(0, loadedCount);
	const stories = useQueries({ queries: loadedIds.map(storyQueryOptions) });
	const lastViewed = useStoriesLastViewed(loadedIds);

	const moreIds = ids.length - loadedIds.length;
	const allFailed =
		stories.length > 0 && stories.every((story) => story.isLoadingError);
	const { rows, remaining } = newestFirst(
		loadedIds.map((id, index) => ({
			id,
			story: stories[index].isLoadingError ? null : stories[index].data,
		})),
		postsWithin(rss.data ?? [], settings.feedWindow),
		{ limit: loadedCount, moreStories: moreIds > 0 && !allFailed },
	);

	const rankingPending = settings.hackerNews && !isOpened && ranking.isPending;
	const isPending =
		rankingPending ||
		rows.some((row) => row.source === "pending") ||
		(rows.length === 0 && rss.isPending);

	const allDeleted =
		rows.length === 0 && moreIds > 0 && !isPending && !allFailed;
	useEffect(() => {
		if (allDeleted) setLoadedCount((count) => count + PAGE_SIZE);
	}, [allDeleted, setLoadedCount]);

	const nextIds = ids.slice(loadedCount, loadedCount + PAGE_SIZE).join();
	useEffect(() => {
		if (isPending || !nextIds) return;
		for (const id of nextIds.split(",").map(Number))
			queryClient.prefetchQuery(storyQueryOptions(id));
	}, [isPending, nextIds, queryClient]);

	return {
		rows: rankingPending ? [] : rows,
		lastViewed,
		isPending: isPending || allDeleted,
		settings,
		newCount,
		hackerNewsFailed:
			settings.hackerNews &&
			((ranking.isLoadingError && !isOpened) ||
				stories.some((story) => story.isLoadingError)),
		rssFailed: rss.isLoadingError,
		nextBatchSize: Math.min(PAGE_SIZE, remaining + moreIds),
		loadMore: () => setLoadedCount((count) => count + PAGE_SIZE),
		showNew: () => {
			if (!latest) return;
			setOpened({ view, ids: latest });
			setLoadedCount(PAGE_SIZE);
		},
		retry: () => {
			for (const query of [ranking, rss, ...stories])
				if (query.isLoadingError) query.refetch();
		},
		refresh: () => {
			if (settings.hackerNews) ranking.refetch();
			rss.refetch();
			setOpened(null);
		},
	};
}
