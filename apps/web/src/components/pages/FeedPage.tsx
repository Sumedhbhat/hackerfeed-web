import { fake, Skeleton } from "@autoskeleton/react";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Tab, TabList, TabPanel, Tabs } from "@hackerfeed/ui/atoms/Tabs";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import * as Sentry from "@sentry/react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { Activity, Suspense, useEffect, useState } from "react";
import { FeedError } from "#/components/organisms/feed/FeedError";
import { FeedPane, FeedStories } from "#/components/organisms/feed/FeedPane";
import { feedTabs } from "#/components/organisms/feed/feedTabs";
import { useHistoryEntryState } from "#/hooks/useHistoryEntryState";
import { HackerNewsFeedKey, PAGE_SIZE } from "#/lib/hacker-news/queries";

const STORY_PLACEHOLDERS: HackerNewsStoryRecord[] = fake.list(
	PAGE_SIZE,
	(i) => ({
		id: fake.id(i, "number"),
		by: fake.text(8, i),
		descendants: 88,
		kids: [],
		score: 888,
		text: null,
		time: null,
		title: fake.sentence(7 + (i % 5), i),
		type: "story",
		url: "https://example.com/",
	}),
);

export function FeedPage() {
	const [activeFeed, setActiveFeed] = useHistoryEntryState<HackerNewsFeedKey>(
		"feed",
		HackerNewsFeedKey.Top,
	);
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
						<TabList aria-label="Feeds">
							{feedTabs.map((feed) => (
								<Tab key={feed.key} value={feed.key}>
									{feed.label}
								</Tab>
							))}
						</TabList>
					</PageHeader>

					{feedTabs.map((feed) => (
						<TabPanel key={feed.key} value={feed.key} keepMounted>
							{openedFeeds.has(feed.key) && (
								<Activity mode={activeFeed === feed.key ? "visible" : "hidden"}>
									<QueryErrorResetBoundary>
										{({ reset }) => (
											<Sentry.ErrorBoundary
												onReset={reset}
												fallback={({ resetError }) => (
													<FeedError feed={feed} onRetry={resetError} />
												)}
											>
												<Suspense
													fallback={
														<Skeleton
															placeholder={STORY_PLACEHOLDERS}
															label="Loading stories"
														>
															{(stories) => (
																<FeedStories
																	feed={feed.key}
																	stories={stories}
																/>
															)}
														</Skeleton>
													}
												>
													<FeedPane
														feed={feed.key}
														prefetchNextBatch={activeFeed === feed.key}
													/>
												</Suspense>
											</Sentry.ErrorBoundary>
										)}
									</QueryErrorResetBoundary>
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
