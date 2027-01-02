import { CHAT_PROVIDERS } from "@hackerfeed/entity-state/chat-providers";
import type { ViewedStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { ExternalLink, TextLink } from "@hackerfeed/ui/atoms/Link";
import { TitleTag } from "@hackerfeed/ui/atoms/TitleTag";
import { ToggleButton } from "@hackerfeed/ui/atoms/Toggle";
import { ToggleLabel } from "@hackerfeed/ui/atoms/ToggleLabel";
import { WideText } from "@hackerfeed/ui/atoms/WideText";
import { ChatLink } from "@hackerfeed/ui/molecules/ChatLink";
import { FeedRow } from "@hackerfeed/ui/molecules/FeedRow";
import { StoryMeta } from "@hackerfeed/ui/molecules/StoryMeta";
import { Bookmark, MessageSquare, Newspaper } from "lucide-react";
import { useChatProvider } from "#/hooks/useAppearance";
import { useFavorites } from "#/hooks/useFavorites";
import { useViewActivity } from "#/hooks/useViewActivity";
import { rememberReturnFocus } from "#/lib/a11y/return-focus";
import {
	buildStoryChatUrl,
	formatStoryAge,
	getDiscussionUrl,
	getStoryDomain,
	getStoryTitle,
	isDiscussionPost,
	splitPostKind,
} from "#/lib/hacker-news/display";

type StoryCardProps = {
	story: ViewedStoryRecord;
	markSaved?: boolean;
	/** Name Hacker News as the source, where other sources show too. */
	showSource?: boolean;
};

export function StoryCard({
	story,
	markSaved = true,
	showSource = false,
}: StoryCardProps) {
	const { isFavorited, toggleFavorite } = useFavorites();
	const { recordStoryView } = useViewActivity();
	const { chatProvider } = useChatProvider();
	const isFav = isFavorited(story.id);
	const viewed = story.lastViewedAt != null;
	const viewedAge = story.lastViewedAt
		? formatStoryAge(Math.floor(story.lastViewedAt.getTime() / 1000))
		: null;

	const title = getStoryTitle(story);
	const { kind: postKind, text: titleText } = splitPostKind(title);
	const comments = story.descendants ?? 0;
	// Ask HN, Show HN and link-less posts open the discussion view instead.
	const opensDiscussion = isDiscussionPost(story);
	const commentLabel = `${comments} ${comments === 1 ? "comment" : "comments"}`;

	function recordRead() {
		recordStoryView(story, "read");
	}

	function recordMiddleClickRead(event: React.MouseEvent) {
		if (event.button === 1) recordRead();
	}

	return (
		<FeedRow
			saved={markSaved && isFav}
			title={
				<Heading level={2} size="row">
					{/* The "card" link: a click anywhere on the row opens the story. */}
					{opensDiscussion ? (
						<TextLink
							to="/story/$storyId"
							params={{ storyId: story.id }}
							variant="card"
							viewed={viewed}
							onClick={(event) => {
								rememberReturnFocus(event.currentTarget);
								recordStoryView(story, "discussion_opened");
							}}
						>
							{postKind ? <TitleTag>{postKind}</TitleTag> : null}
							{titleText}
						</TextLink>
					) : (
						<ExternalLink
							href={story.url ?? getDiscussionUrl(story.id)}
							variant="card"
							viewed={viewed}
							onClick={recordRead}
							onAuxClick={recordMiddleClickRead}
						>
							{postKind ? <TitleTag>{postKind}</TitleTag> : null}
							{titleText}
						</ExternalLink>
					)}
				</Heading>
			}
			meta={
				<StoryMeta
					source={
						showSource ? { icon: Newspaper, name: "Hacker News" } : undefined
					}
					domain={story.url ? getStoryDomain(story.url) : null}
					score={story.score}
					by={story.by}
					age={formatStoryAge(story.time)}
					viewed={viewedAge}
				/>
			}
			actions={[
				<ChatLink
					key="chat"
					title={title}
					providerName={CHAT_PROVIDERS[chatProvider].name}
					chatUrl={buildStoryChatUrl(story, chatProvider)}
					onOpen={() => recordStoryView(story, "chat_opened")}
				/>,
				<ButtonLink
					key="comments"
					variant={comments > 0 ? "ghost" : "quiet"}
					to="/story/$storyId"
					params={{ storyId: story.id }}
					aria-label={`${commentLabel}: ${title}`}
					onClick={(event) => {
						rememberReturnFocus(event.currentTarget);
						recordStoryView(story, "discussion_opened");
					}}
				>
					<Icon icon={MessageSquare} />
					<span>
						{comments}
						<WideText>{comments === 1 ? " comment" : " comments"}</WideText>
					</span>
				</ButtonLink>,
			]}
			save={
				<ToggleButton
					aria-label={`${isFav ? "Saved" : "Save"} ${title}`}
					pressed={isFav}
					onPressedChange={() => toggleFavorite(story)}
				>
					<Icon icon={Bookmark} filled={isFav} />
					<ToggleLabel on={isFav} offLabel="Save" onLabel="Saved" />
				</ToggleButton>
			}
		/>
	);
}
