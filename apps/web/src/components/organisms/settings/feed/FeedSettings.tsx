import {
	type FeedWindow,
	feedWindowSchema,
} from "@hackerfeed/entity-state/feed";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { PanelSection } from "@hackerfeed/ui/atoms/PanelSection";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Skeleton, SkeletonGroup } from "@hackerfeed/ui/atoms/Skeleton";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import {
	ToggleButton,
	ToggleGroup,
	ToggleGroupItem,
} from "@hackerfeed/ui/atoms/Toggle";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { AlignLeft, Layers, RefreshCw } from "lucide-react";
import { useFeedSettings } from "#/hooks/useFeedSettings";
import { useRefreshRssFeeds, useRssFeeds } from "#/hooks/useRssFeeds";
import { useSettings } from "#/hooks/useSettings";
import { AddRssFeedForm } from "./AddRssFeedForm";
import { HackerNewsSource } from "./HackerNewsSource";
import { RssSource } from "./RssSource";

const WINDOW_NAMES: Record<FeedWindow, string> = {
	week: "Past week",
	month: "Past month",
	any: "Any time",
};

function GeneralFeedSettings() {
	const { settings, change } = useFeedSettings();
	return (
		<Stack gap="md" align="start">
			<Heading level={3} size="small">
				General
			</Heading>
			<Text as="div" id="feed-window-label">
				Show posts from
			</Text>
			<ToggleGroup
				value={settings.feedWindow}
				onValueChange={(value) => change({ name: "feedWindow", value })}
				layout="segmented"
				aria-labelledby="feed-window-label"
			>
				{feedWindowSchema.options.map((window) => (
					<ToggleGroupItem key={window} variant="segment" value={window}>
						{WINDOW_NAMES[window]}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<ToggleButton
				variant="secondary"
				pressed={settings.feedSummaries}
				onPressedChange={(value) => change({ name: "feedSummaries", value })}
			>
				<AlignLeft size={15} aria-hidden="true" />
				Show summaries under titles
			</ToggleButton>
		</Stack>
	);
}

function FeedSources() {
	const feeds = useRssFeeds();
	const refresh = useRefreshRssFeeds();

	return (
		<Stack gap="md">
			<Row justify="between" wrap>
				<Heading level={3} size="small" id="feed-sources-heading">
					Sources
				</Heading>
				{feeds.data && feeds.data.length > 1 ? (
					<Button
						variant="quiet"
						busy={refresh.isPending}
						onClick={() => refresh.mutate(feeds.data)}
					>
						<RefreshCw size={15} aria-hidden="true" />
						{refresh.isPending ? "Refreshing…" : "Refresh all"}
					</Button>
				) : null}
			</Row>
			<Stack as="ul" gap="md" aria-labelledby="feed-sources-heading">
				<HackerNewsSource />
				{feeds.data?.map((feed) => (
					<RssSource key={feed.id} feed={feed} />
				))}
			</Stack>
			{feeds.isLoadingError ? (
				<InlineNotice
					message="Couldn't load your RSS feeds."
					action={
						<Button variant="quiet" onClick={() => feeds.refetch()}>
							Retry
						</Button>
					}
				/>
			) : null}
			{feeds.isPending ? (
				<SkeletonGroup>
					<Skeleton height="block" shape="block" />
				</SkeletonGroup>
			) : null}
		</Stack>
	);
}

/** Settings section for what the feed on Stories is made of. */
export function FeedSettings() {
	const settings = useSettings();
	return (
		<PanelSection aria-labelledby="feed-heading">
			<Stack gap="lg">
				<Stack gap="sm">
					<IconHeading icon={Layers} id="feed-heading">
						Feed
					</IconHeading>
					<Text tone="soft" relaxed>
						Stories is one list, newest first, made from the sources you turn on
						here.
					</Text>
				</Stack>
				{settings.isLoadingError ? (
					<InlineNotice
						message="Couldn't load your feed settings."
						action={
							<Button variant="secondary" onClick={() => settings.refetch()}>
								Try again
							</Button>
						}
					/>
				) : (
					<>
						<GeneralFeedSettings />
						<FeedSources />
						<AddRssFeedForm />
					</>
				)}
			</Stack>
		</PanelSection>
	);
}
