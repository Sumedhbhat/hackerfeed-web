import { Button, ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { ReadingList } from "@hackerfeed/ui/atoms/ReadingList";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { LoadMoreButton } from "@hackerfeed/ui/molecules/LoadMoreButton";
import { StoryCardSkeleton } from "@hackerfeed/ui/molecules/StoryCardSkeleton";
import { StoryListSkeleton } from "@hackerfeed/ui/molecules/StoryListSkeleton";
import { FeedError } from "#/components/organisms/feed/FeedError";
import { RssItemCard } from "#/components/organisms/feed/RssItemCard";
import { StoryCard } from "#/components/organisms/story/StoryCard";
import { useFeed } from "#/hooks/useFeed";
import { useLoadMoreFocus } from "#/hooks/useLoadMoreFocus";
import { useRestoreReturnFocus } from "#/hooks/useRestoreReturnFocus";
import { PAGE_SIZE } from "#/lib/hacker-news/queries";

const LIST_ID = "feed-stories";

function EmptyFeed({
	hackerNewsOn,
	onRefresh,
}: {
	hackerNewsOn: boolean;
	onRefresh: () => void;
}) {
	return (
		<EmptyState
			kicker="Nothing here yet"
			title="Your feed is empty."
			headingSize="section"
			description={
				hackerNewsOn
					? "Your sources came back with nothing. A quick refresh should pick up new stories."
					: "Hacker News is off and your RSS feeds have no posts to show. Turn on a source, add a feed or show older posts."
			}
			action={
				<Row wrap>
					<ButtonLink to="/settings">Feed settings</ButtonLink>
					<Button variant="secondary" onClick={onRefresh}>
						Refresh feed
					</Button>
				</Row>
			}
		/>
	);
}

export function FeedPane() {
	const feed = useFeed();
	const { rows, isPending } = feed;
	const firstPending = rows.findIndex((row) => row.source === "pending");
	const readyCount = firstPending === -1 ? rows.length : firstPending;
	const withFocus = useLoadMoreFocus(LIST_ID, readyCount);
	useRestoreReturnFocus(!isPending && rows.length > 0);

	if (rows.every((row) => row.source === "pending")) {
		if (isPending) return <StoryListSkeleton count={PAGE_SIZE} />;
		if (feed.hackerNewsFailed || feed.rssFailed)
			return <FeedError onRetry={feed.retry} />;
		return (
			<EmptyFeed
				hackerNewsOn={feed.settings.hackerNews}
				onRefresh={feed.refresh}
			/>
		);
	}

	const failed = [
		feed.hackerNewsFailed && "Hacker News",
		feed.rssFailed && "your RSS feeds",
	].filter(Boolean);

	return (
		<Stack gap="md">
			{failed.length > 0 ? (
				<InlineNotice
					boxed
					message={`Couldn't load everything from ${failed.join(" and ")}.`}
					action={
						<Button variant="secondary" onClick={feed.retry}>
							Retry
						</Button>
					}
				/>
			) : null}
			{feed.newCount > 0 ? (
				<Button variant="soft" onClick={withFocus(feed.showNew, 0)}>
					Show {feed.newCount} new {feed.newCount === 1 ? "story" : "stories"}
				</Button>
			) : null}
			<ReadingList
				ordered
				id={LIST_ID}
				aria-label="Stories"
				aria-busy={isPending}
			>
				{rows.map((row) => {
					if (row.source === "pending")
						return <StoryCardSkeleton key={row.key} />;
					if (row.source === "rss")
						return (
							<RssItemCard
								key={row.key}
								item={row.item}
								showSummary={feed.settings.feedSummaries}
							/>
						);
					return (
						<StoryCard
							key={row.key}
							story={{
								...row.story,
								lastViewedAt: feed.lastViewed.get(row.story.id) ?? null,
							}}
							showSource
						/>
					);
				})}
			</ReadingList>

			{feed.nextBatchSize > 0 || isPending ? (
				<LoadMoreButton
					label={isPending ? "Loading..." : `Load ${feed.nextBatchSize} more`}
					onClick={withFocus(feed.loadMore)}
					busy={isPending}
				/>
			) : null}
		</Stack>
	);
}
