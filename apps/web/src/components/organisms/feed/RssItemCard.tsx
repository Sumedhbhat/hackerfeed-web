import { CHAT_PROVIDERS } from "@hackerfeed/entity-state/chat-providers";
import type { RssItem } from "@hackerfeed/entity-state/rss-feeds";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { ExternalLink } from "@hackerfeed/ui/atoms/Link";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ChatLink } from "@hackerfeed/ui/molecules/ChatLink";
import { FeedRow } from "@hackerfeed/ui/molecules/FeedRow";
import { StoryMeta } from "@hackerfeed/ui/molecules/StoryMeta";
import { useChatProvider } from "#/hooks/useAppearance";
import {
	buildRssItemChatUrl,
	formatDateAge,
	getHostname,
} from "#/lib/rss/display";

export function RssItemCard({
	item,
	showFeed = true,
}: {
	item: RssItem;
	/** Off inside a feed's own group, where its name is the heading. */
	showFeed?: boolean;
}) {
	const { chatProvider } = useChatProvider();

	return (
		<FeedRow
			title={
				<Heading level={showFeed ? 2 : 3} size="row">
					{item.url ? (
						<ExternalLink href={item.url} variant="card">
							{item.title}
						</ExternalLink>
					) : (
						item.title
					)}
				</Heading>
			}
			meta={
				<Stack gap="sm">
					<StoryMeta
						domain={showFeed ? item.feedTitle : getHostname(item.url)}
						age={formatDateAge(item.publishedAt)}
						by={item.author}
					/>
					{item.summary ? (
						<Text tone="soft" relaxed>
							{item.summary}
						</Text>
					) : null}
				</Stack>
			}
			actions={[
				<ChatLink
					key="chat"
					title={item.title}
					providerName={CHAT_PROVIDERS[chatProvider].name}
					chatUrl={buildRssItemChatUrl(item, chatProvider)}
				/>,
			]}
			save={null}
		/>
	);
}
