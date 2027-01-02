import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Tab, TabList, TabPanel, Tabs } from "@hackerfeed/ui/atoms/Tabs";
import { ToggleGroup, ToggleGroupItem } from "@hackerfeed/ui/atoms/Toggle";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { StoryListSkeleton } from "@hackerfeed/ui/molecules/StoryListSkeleton";
import * as Sentry from "@sentry/react";
import { GalleryVerticalEnd, List } from "lucide-react";
import { Activity, Suspense, useEffect, useState } from "react";
import { FeedError } from "#/components/organisms/feed/FeedError";
import { FeedPane } from "#/components/organisms/feed/FeedPane";
import { feedTabs } from "#/components/organisms/feed/feedTabs";
import { StoryDeck } from "#/components/organisms/feed/StoryDeck";
import { useCardView } from "#/hooks/useCardView";
import { useHistoryEntryState } from "#/hooks/useHistoryEntryState";
import { HackerNewsFeedKey, PAGE_SIZE } from "#/lib/hacker-news/queries";

type FeedView = "list" | "cards";

export function FeedPage() {
	const [activeFeed, setActiveFeed] = useHistoryEntryState<HackerNewsFeedKey>(
		"feed",
		HackerNewsFeedKey.Top,
	);
	const { cardView = false } = useCardView();
	const [chosenView, setView] = useHistoryEntryState<FeedView>(
		"feed:view",
		"list",
	);
	const view = cardView ? chosenView : "list";
	const [openedFeeds, setOpenedFeeds] = useState(() => new Set([activeFeed]));

	function openFeed(feed: HackerNewsFeedKey) {
		setActiveFeed(feed);
		setOpenedFeeds((opened) => new Set(opened).add(feed));
	}

	useEffect(
		() =>
			whenPageIdle(() =>
				setOpenedFeeds(new Set(feedTabs.map((feed) => feed.key))),
			),
		[],
	);

	return (
		<PageContainer>
			<Tabs value={activeFeed} onValueChange={openFeed}>
				<Stack gap="lg">
					<PageHeader title="Stories" hideTitle>
						<Row justify="between" wrap gap="md">
							<TabList aria-label="Feeds">
								{feedTabs.map((feed) => (
									<Tab key={feed.key} value={feed.key}>
										{feed.label}
									</Tab>
								))}
							</TabList>
							{cardView ? (
								<ToggleGroup
									layout="segmented"
									value={view}
									onValueChange={setView}
									aria-label="View"
								>
									<ToggleGroupItem variant="segment" value="list">
										<Icon icon={List} />
										List
									</ToggleGroupItem>
									<ToggleGroupItem variant="segment" value="cards">
										<Icon icon={GalleryVerticalEnd} />
										Cards
									</ToggleGroupItem>
								</ToggleGroup>
							) : null}
						</Row>
					</PageHeader>

					{feedTabs.map((feed) => (
						<TabPanel key={feed.key} value={feed.key} keepMounted>
							{openedFeeds.has(feed.key) && (
								<Activity mode={activeFeed === feed.key ? "visible" : "hidden"}>
									<Sentry.ErrorBoundary
										fallback={({ resetError }) => (
											<FeedError feed={feed} onRetry={resetError} />
										)}
									>
										<Suspense
											fallback={<StoryListSkeleton count={PAGE_SIZE} />}
										>
											{view === "cards" ? (
												<StoryDeck feed={feed.key} />
											) : (
												<FeedPane
													feed={feed.key}
													prefetchNextBatch={activeFeed === feed.key}
												/>
											)}
										</Suspense>
									</Sentry.ErrorBoundary>
								</Activity>
							)}
						</TabPanel>
					))}
				</Stack>
			</Tabs>
		</PageContainer>
	);
}

function whenPageIdle(callback: () => void) {
	let idle: number | undefined;
	const schedule = () => {
		idle = window.requestIdleCallback
			? window.requestIdleCallback(callback)
			: window.setTimeout(callback, 1);
	};
	if (document.readyState === "complete") schedule();
	else window.addEventListener("load", schedule, { once: true });

	return () => {
		window.removeEventListener("load", schedule);
		if (idle === undefined) return;
		if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
		else window.clearTimeout(idle);
	};
}
