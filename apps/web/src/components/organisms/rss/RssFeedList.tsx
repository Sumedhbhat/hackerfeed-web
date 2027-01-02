import type { RssFeed } from "@hackerfeed/entity-state/rss-feeds";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { ExternalLink } from "@hackerfeed/ui/atoms/Link";
import { PanelSection } from "@hackerfeed/ui/atoms/PanelSection";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Skeleton, SkeletonGroup } from "@hackerfeed/ui/atoms/Skeleton";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ConfirmButton } from "@hackerfeed/ui/molecules/ConfirmButton";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { StoryMeta } from "@hackerfeed/ui/molecules/StoryMeta";
import { RefreshCw, Rss } from "lucide-react";
import {
	useRefreshRssFeeds,
	useRemoveRssFeed,
	useRssFeeds,
} from "#/hooks/useRssFeeds";
import { formatDateAge, RSS_PROBLEM_MESSAGES } from "#/lib/rss/display";

function FeedEntry({ feed }: { feed: RssFeed }) {
	const refresh = useRefreshRssFeeds();
	const remove = useRemoveRssFeed();

	return (
		<Stack gap="sm">
			<Stack gap="xs">
				<Heading level={3} size="small" breakAnywhere>
					{feed.siteUrl ? (
						<ExternalLink href={feed.siteUrl}>{feed.title}</ExternalLink>
					) : (
						feed.title
					)}
				</Heading>
				<Text size="xs" tone="soft" breakAnywhere>
					{feed.url}
				</Text>
				<StoryMeta
					trailing={
						<>
							<span>
								{feed.itemCount} {feed.itemCount === 1 ? "post" : "posts"}
							</span>
							<span>
								Checked {formatDateAge(feed.lastFetchedAt)?.toLowerCase()}
							</span>
						</>
					}
				/>
				{feed.lastProblem ? (
					<InlineNotice
						message={`Last refresh failed: ${RSS_PROBLEM_MESSAGES[feed.lastProblem]}`}
					/>
				) : null}
			</Stack>
			<Row gap="sm" wrap>
				<Button
					variant="secondary"
					busy={refresh.isPending}
					aria-label={`Refresh ${feed.title}`}
					onClick={() => refresh.mutate([feed])}
				>
					<RefreshCw size={15} aria-hidden="true" />
					{refresh.isPending ? "Refreshing…" : "Refresh"}
				</Button>
				<ConfirmButton
					variant="quiet"
					triggerLabel={`Remove ${feed.title}`}
					title={`Remove ${feed.title}?`}
					description="Its posts leave your RSS tab. You can add the feed again later."
					confirmLabel="Remove feed"
					disabled={remove.isPending}
					onConfirm={() => remove.mutate(feed)}
				>
					Remove
				</ConfirmButton>
			</Row>
		</Stack>
	);
}

/** The feeds the reader follows, each with refresh and remove. */
export function RssFeedList() {
	const feeds = useRssFeeds();
	const count = feeds.data?.length;

	return (
		<PanelSection aria-labelledby="rss-feeds-heading">
			<Stack gap="md">
				<IconHeading icon={Rss} id="rss-feeds-heading">
					{count === undefined ? "Your feeds" : `Your feeds (${count})`}
				</IconHeading>
				{feeds.data ? (
					feeds.data.length === 0 ? (
						<Text tone="soft">You don't follow any feeds yet.</Text>
					) : (
						<Stack gap="lg" divided>
							{feeds.data.map((feed) => (
								<FeedEntry key={feed.id} feed={feed} />
							))}
						</Stack>
					)
				) : feeds.isError ? (
					<InlineNotice
						message="Couldn't load your feeds."
						action={
							<Button variant="quiet" onClick={() => feeds.refetch()}>
								Retry
							</Button>
						}
					/>
				) : (
					<SkeletonGroup>
						<Stack gap="md">
							<Skeleton width="14rem" height="md" shape="block" />
							<Skeleton width="20rem" height="md" shape="block" />
						</Stack>
					</SkeletonGroup>
				)}
			</Stack>
		</PanelSection>
	);
}
