import type { AlertFeedback } from "@hackerfeed/entity-state/interest-alerts";
import type { StoryAlertNotification } from "@hackerfeed/entity-state/notifications";
import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { ExternalLink } from "@hackerfeed/ui/atoms/Link";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ToggleButton } from "@hackerfeed/ui/atoms/Toggle";
import { WideText } from "@hackerfeed/ui/atoms/WideText";
import { NotificationRow } from "@hackerfeed/ui/molecules/NotificationRow";
import { MessageSquare, TrendingUp } from "lucide-react";
import { useInterestAlertActions } from "#/hooks/useInterestAlerts";
import { useViewActivity } from "#/hooks/useViewActivity";
import { rememberReturnFocus } from "#/lib/a11y/return-focus";
import { getDiscussionUrl, getStoryDomain } from "#/lib/hacker-news/display";
import { formatInZone } from "#/lib/notifications/time";

type AlertedStory = StoryAlertNotification["story"];

const toStoryRecord = (story: AlertedStory) => ({
	by: null,
	descendants: story.commentCount,
	id: story.hnStoryId,
	kids: [],
	score: story.points,
	text: null,
	time: Math.floor(Date.parse(story.postedAt) / 1000),
	title: story.title,
	type: "story" as const,
	url: story.url,
});

export function StoryAlertItem({
	notification,
	timeZone,
}: {
	notification: StoryAlertNotification;
	timeZone: string;
}) {
	const { story } = notification;
	const { opened, feedback } = useInterestAlertActions();
	const { recordStoryView } = useViewActivity();
	const record = toStoryRecord(story);

	const open = (action: "read" | "discussion_opened") => {
		recordStoryView(record, action);
		if (!story.openedAt) opened.mutate(story.alertId);
	};
	const choose = (value: AlertFeedback) => (pressed: boolean) =>
		feedback.mutate({ id: story.alertId, feedback: pressed ? value : null });
	const comments = `${story.commentCount} ${story.commentCount === 1 ? "comment" : "comments"}`;

	return (
		<NotificationRow
			icon={TrendingUp}
			unread={!notification.read}
			title={
				<Text as="div" weight="semibold">
					<ExternalLink
						href={story.url ?? getDiscussionUrl(story.hnStoryId)}
						variant="card"
						viewed={story.openedAt !== null}
						onClick={() => open("read")}
						onAuxClick={(event) => {
							if (event.button === 1) open("read");
						}}
					>
						{story.title}
					</ExternalLink>
				</Text>
			}
			meta={
				<Text as="div" size="xs" tone="soft">
					Because you follow “{story.topic}” · {story.points} points
					{story.url ? ` · ${getStoryDomain(story.url)}` : ""} ·{" "}
					<time dateTime={notification.createdAt}>
						{formatInZone(notification.createdAt, timeZone)}
					</time>
				</Text>
			}
			actions={
				<>
					<ButtonLink
						variant="ghost"
						to="/story/$storyId"
						params={{ storyId: story.hnStoryId }}
						aria-label={`${comments}: ${story.title}`}
						onClick={(event) => {
							rememberReturnFocus(event.currentTarget);
							open("discussion_opened");
						}}
					>
						<Icon icon={MessageSquare} />
						<span>
							{story.commentCount}
							<WideText>
								{story.commentCount === 1 ? " comment" : " comments"}
							</WideText>
						</span>
					</ButtonLink>
					<ToggleButton
						pressed={story.feedback === "useful"}
						onPressedChange={choose("useful")}
						aria-label={`Useful: ${story.title}`}
					>
						Useful
					</ToggleButton>
					<ToggleButton
						pressed={story.feedback === "not_interested"}
						onPressedChange={choose("not_interested")}
						aria-label={`Not for me: ${story.title}`}
					>
						Not for me
					</ToggleButton>
				</>
			}
		/>
	);
}
