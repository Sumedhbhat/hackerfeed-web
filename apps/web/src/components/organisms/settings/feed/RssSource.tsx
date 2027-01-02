import type { RssFeed } from "@hackerfeed/entity-state/rss-feeds";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { ExternalLink } from "@hackerfeed/ui/atoms/Link";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { ConfirmButton } from "@hackerfeed/ui/molecules/ConfirmButton";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { StoryMeta } from "@hackerfeed/ui/molecules/StoryMeta";
import { RefreshCw, Rss } from "lucide-react";
import {
	useRefreshRssFeeds,
	useRemoveRssFeed,
	useSetRssFeedEnabled,
} from "#/hooks/useRssFeeds";
import {
	formatDateAge,
	getHostname,
	RSS_PROBLEM_MESSAGES,
} from "#/lib/rss/display";
import { SourceCard } from "./SourceCard";

export function RssSource({ feed }: { feed: RssFeed }) {
	const refresh = useRefreshRssFeeds();
	const remove = useRemoveRssFeed();
	const setEnabled = useSetRssFeedEnabled();

	return (
		<SourceCard
			icon={Rss}
			name={feed.title}
			enabled={feed.enabled}
			onEnabledChange={(enabled) => setEnabled.mutate({ id: feed.id, enabled })}
		>
			<Stack gap="xs">
				<StoryMeta
					trailing={
						<>
							<ExternalLink href={feed.siteUrl ?? feed.url}>
								{getHostname(feed.siteUrl ?? feed.url)}
							</ExternalLink>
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
					description="Its posts leave your feed. You can add it again later."
					confirmLabel="Remove feed"
					disabled={remove.isPending}
					onConfirm={() => remove.mutate(feed)}
				>
					Remove
				</ConfirmButton>
			</Row>
		</SourceCard>
	);
}
