import type { RssItem } from "@hackerfeed/entity-state/rss-feeds";
import { Button, ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { ReadingList } from "@hackerfeed/ui/atoms/ReadingList";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { LoadMoreButton } from "@hackerfeed/ui/molecules/LoadMoreButton";
import { SortToolbar } from "@hackerfeed/ui/molecules/SortToolbar";
import { StoryListSkeleton } from "@hackerfeed/ui/molecules/StoryListSkeleton";
import { RefreshCw, Rss } from "lucide-react";
import { useState } from "react";
import { signIn, useAuthSession } from "#/hooks/useAuthSession";
import { useHistoryEntryState } from "#/hooks/useHistoryEntryState";
import {
	useRefreshRssFeeds,
	useRssFeeds,
	useRssItems,
} from "#/hooks/useRssFeeds";
import { PAGE_SIZE } from "#/lib/hacker-news/queries";
import { RssItemCard } from "./RssItemCard";

type RssView = "latest" | "feed";

const VIEWS = [
	{ value: "latest", label: "Latest" },
	{ value: "feed", label: "Feed" },
] as const;

function groupByFeed(items: RssItem[]) {
	const groups = new Map<string, { title: string; items: RssItem[] }>();
	for (const item of items) {
		const group = groups.get(item.feedId);
		if (group) group.items.push(item);
		else groups.set(item.feedId, { title: item.feedTitle, items: [item] });
	}
	return [...groups.entries()];
}

function LatestItems({ items }: { items: RssItem[] }) {
	const [shown, setShown] = useState(PAGE_SIZE);
	const more = Math.min(PAGE_SIZE, items.length - shown);
	return (
		<Stack gap="md">
			<ReadingList ordered aria-label="Latest RSS items">
				{items.slice(0, shown).map((item) => (
					<RssItemCard key={item.id} item={item} />
				))}
			</ReadingList>
			{more > 0 ? (
				<LoadMoreButton
					label={`Load ${more} more`}
					onClick={() => setShown(shown + PAGE_SIZE)}
				/>
			) : null}
		</Stack>
	);
}

function ItemsByFeed({ items }: { items: RssItem[] }) {
	return (
		<Stack gap="xl">
			{groupByFeed(items).map(([feedId, group]) => (
				<Stack
					as="section"
					gap="md"
					key={feedId}
					aria-labelledby={`rss-${feedId}`}
				>
					<Heading level={2} size="small" id={`rss-${feedId}`}>
						{group.title}
					</Heading>
					<ReadingList ordered aria-label={`${group.title} items`}>
						{group.items.map((item) => (
							<RssItemCard key={item.id} item={item} showFeed={false} />
						))}
					</ReadingList>
				</Stack>
			))}
		</Stack>
	);
}

/** The reader's RSS items, newest first or grouped under each feed. */
export function RssReader() {
	const { user, isLoading } = useAuthSession();
	const feeds = useRssFeeds();
	const items = useRssItems();
	const refresh = useRefreshRssFeeds();
	const [view, setView] = useHistoryEntryState<RssView>("rss-view", "latest");

	if (!isLoading && !user) {
		return (
			<EmptyState
				kicker="RSS"
				title="Sign in to read your RSS feeds."
				headingLevel={2}
				headingSize="section"
				description="Follow any blog or site with an RSS or Atom feed and read it here next to Hacker News."
				action={<Button onClick={() => signIn("/")}>Sign in</Button>}
			/>
		);
	}

	if (!feeds.data || !items.data) {
		if (feeds.isError || items.isError) {
			return (
				<EmptyState
					kicker="Feeds unavailable"
					title="Couldn't load your RSS items."
					headingLevel={2}
					headingSize="section"
					action={
						<Button
							variant="secondary"
							onClick={() => {
								feeds.refetch();
								items.refetch();
							}}
						>
							Retry
						</Button>
					}
				/>
			);
		}
		return <StoryListSkeleton count={PAGE_SIZE} />;
	}

	if (feeds.data.length === 0) {
		return (
			<EmptyState
				kicker="No feeds yet"
				title="Follow a blog or site to read it here."
				headingLevel={2}
				headingSize="section"
				description="Add any RSS or Atom feed. Its newest posts show up in this tab."
				action={
					<ButtonLink to="/rss">
						<Icon icon={Rss} />
						Add a feed
					</ButtonLink>
				}
			/>
		);
	}

	return (
		<Stack gap="lg">
			<SortToolbar
				options={VIEWS}
				value={view}
				onChange={setView}
				action={
					<Row gap="sm">
						<Button
							variant="secondary"
							busy={refresh.isPending}
							onClick={() => refresh.mutate(feeds.data)}
						>
							<Icon icon={RefreshCw} />
							{refresh.isPending ? "Refreshing…" : "Refresh"}
						</Button>
						<ButtonLink to="/rss" variant="secondary">
							<Icon icon={Rss} />
							Manage
						</ButtonLink>
					</Row>
				}
			/>
			{items.data.length === 0 ? (
				<EmptyState
					kicker="Nothing new"
					title="Your feeds have no posts yet."
					headingLevel={2}
					headingSize="section"
				/>
			) : view === "latest" ? (
				<LatestItems items={items.data} />
			) : (
				<ItemsByFeed items={items.data} />
			)}
		</Stack>
	);
}
