import type { ViewedStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { ReadingList } from "@hackerfeed/ui/atoms/ReadingList";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { LoadMoreButton } from "@hackerfeed/ui/molecules/LoadMoreButton";
import { useSuspenseQueries } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Activity, Suspense } from "react";
import { feedTabs } from "#/components/organisms/feed/feedTabs";
import { StoryCard } from "#/components/organisms/story/StoryCard";
import { FeedStatus, useFeed } from "#/hooks/useFeed";
import { useLoadMoreFocus } from "#/hooks/useLoadMoreFocus";
import { useRestoreReturnFocus } from "#/hooks/useRestoreReturnFocus";
import { useStoriesLastViewed } from "#/hooks/useStoriesLastViewed";
import {
	type HackerNewsFeedKey,
	storyQueryOptions,
} from "#/lib/hacker-news/queries";

function NextBatchPrefetcher({ ids }: { ids: number[] }) {
	useSuspenseQueries({ queries: ids.map((id) => storyQueryOptions(id)) });
	return null;
}

type FeedPaneProps = {
	feed: HackerNewsFeedKey;
	/** Fetch the stories behind "Load more" ahead of the click. */
	prefetchNextBatch: boolean;
};

export function FeedPane({ feed, prefetchNextBatch }: FeedPaneProps) {
	const {
		displayedIds,
		nextBatchIds,
		storyQueries,
		isPending,
		hasMore,
		nextBatchSize,
		activeStatus,
		loadMore,
		refetch,
	} = useFeed(feed);
	const lastViewed = useStoriesLastViewed(displayedIds);

	const renderedCount = storyQueries
		.slice(0, displayedIds.length)
		.filter((query) => query?.data).length;
	const withFocus = useLoadMoreFocus(feedListId(feed), renderedCount);
	useRestoreReturnFocus(renderedCount > 0);

	const stories = displayedIds.flatMap((storyId, i) => {
		const story = storyQueries[i]?.data;
		return story
			? [{ ...story, lastViewedAt: lastViewed.get(storyId) ?? null }]
			: [];
	});

	if (activeStatus === FeedStatus.Empty) {
		return (
			<EmptyState
				kicker="Nothing here yet"
				title={`No ${feedLabel(feed).toLowerCase()} stories found.`}
				headingLevel={3}
				headingSize="section"
				description="The feed came back empty. A quick refresh should pick up new items."
				action={
					<Button variant="secondary" onClick={refetch}>
						Refresh feed <Icon icon={ArrowRight} />
					</Button>
				}
			/>
		);
	}

	return (
		<Stack gap="md">
			<FeedStories feed={feed} stories={stories} />

			{hasMore && (
				<LoadMoreButton
					label={isPending ? "Loading..." : `Load ${nextBatchSize} more`}
					onClick={withFocus(loadMore)}
					busy={isPending}
				/>
			)}

			{prefetchNextBatch && hasMore && nextBatchIds.length > 0 && (
				<Activity mode="hidden">
					<Suspense fallback={null}>
						<NextBatchPrefetcher ids={nextBatchIds} />
					</Suspense>
				</Activity>
			)}
		</Stack>
	);
}

export function FeedStories({
	feed,
	stories,
}: {
	feed: HackerNewsFeedKey;
	stories: ViewedStoryRecord[];
}) {
	return (
		<ReadingList
			ordered
			id={feedListId(feed)}
			aria-label={`${feedLabel(feed)} stories`}
		>
			{stories.map((story) => (
				<StoryCard key={`${feed}-${story.id}`} story={story} />
			))}
		</ReadingList>
	);
}

function feedListId(feed: HackerNewsFeedKey) {
	return `feed-${feed}-stories`;
}

function feedLabel(feed: HackerNewsFeedKey) {
	return (feedTabs.find((f) => f.key === feed) ?? feedTabs[0])?.label ?? feed;
}
