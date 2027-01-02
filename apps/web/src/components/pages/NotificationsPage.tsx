import { Skeleton } from "@autoskeleton/react";
import type { PaperNotification } from "@hackerfeed/entity-state/notifications";
import { Button, ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { TextLink } from "@hackerfeed/ui/atoms/Link";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { ReadingList } from "@hackerfeed/ui/atoms/ReadingList";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { NotificationRow } from "@hackerfeed/ui/molecules/NotificationRow";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { CalendarClock, FileText, Settings, TrendingUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StoryAlertItem } from "#/components/organisms/alerts/StoryAlertItem";
import { useFeatureFlag } from "#/hooks/useFeatureFlags";
import { useNotificationInbox } from "#/hooks/useNotifications";
import { formatEditionDate } from "#/lib/dates/edition";
import { deviceTimeZone, formatInZone } from "#/lib/notifications/time";

const PLACEHOLDERS: PaperNotification[] = ["a", "b"].map((id) => ({
	id,
	kind: "new_papers",
	editionDate: "2026-01-01",
	paperCount: 30,
	createdAt: "2026-01-01T00:00:00.000Z",
	read: true,
}));

const papers = (count: number) =>
	`${count} new ${count === 1 ? "paper" : "papers"}`;

function title(notification: PaperNotification) {
	return notification.kind === "daily_digest"
		? `Your daily digest: ${papers(notification.paperCount)}`
		: `${papers(notification.paperCount)} just arrived`;
}

function PaperNotificationItem({
	notification,
	timeZone,
}: {
	notification: PaperNotification;
	timeZone: string;
}) {
	return (
		<NotificationRow
			icon={notification.kind === "daily_digest" ? CalendarClock : FileText}
			unread={!notification.read}
			title={
				<Text as="div" weight="semibold">
					<TextLink
						to="/papers"
						search={{ date: notification.editionDate }}
						variant="card"
					>
						{title(notification)}
					</TextLink>
				</Text>
			}
			meta={
				<Text as="div" size="xs" tone="soft">
					{formatEditionDate(notification.editionDate)} edition ·{" "}
					<time dateTime={notification.createdAt}>
						{formatInZone(notification.createdAt, timeZone)}
					</time>
				</Text>
			}
		/>
	);
}

export function NotificationsPage() {
	const { data, isError, refetch, markRead } = useNotificationInbox();
	const [timeZone] = useState(deviceTimeZone);
	const storyAlerts = useFeatureFlag("interestAlerts");
	const newest = data?.items[0]?.createdAt;
	const hasUnread = (data?.unreadCount ?? 0) > 0;

	const markedThrough = useRef<string | null>(null);
	useEffect(() => {
		if (!newest || !hasUnread || markedThrough.current === newest) return;
		markedThrough.current = newest;
		markRead(newest);
	}, [newest, hasUnread, markRead]);

	return (
		<PageContainer spacing="compact">
			<Stack gap="section">
				<PageHeader
					title="Notifications"
					description={`${storyAlerts ? "New research papers and stories on topics you follow" : "New research papers"}, shown in your time zone, ${timeZone.replaceAll("_", " ")}.`}
				>
					{storyAlerts ? (
						<ButtonLink to="/alerts" variant="secondary">
							<TrendingUp size={15} aria-hidden="true" />
							Topics
						</ButtonLink>
					) : null}
					<ButtonLink to="/settings" hash="notifications" variant="secondary">
						<Settings size={15} aria-hidden="true" />
						Settings
					</ButtonLink>
				</PageHeader>
				{isError ? (
					<EmptyState
						headingSize="section"
						title="Couldn't load your notifications"
						description="Check your connection and try again."
						action={
							<Button variant="secondary" onClick={() => refetch()}>
								Try again
							</Button>
						}
					/>
				) : (
					<Skeleton
						data={data?.items}
						placeholder={PLACEHOLDERS}
						label="Loading notifications"
					>
						{(items) =>
							items.length === 0 ? (
								<EmptyState
									headingSize="section"
									title="Nothing yet"
									description="Turn on notifications in settings to hear when new research papers arrive, or get one digest a day at a time you choose."
									action={
										<ButtonLink
											to="/settings"
											hash="notifications"
											variant="primary"
										>
											Choose notifications
										</ButtonLink>
									}
								/>
							) : (
								<ReadingList aria-label="Notifications">
									{items.map((notification) =>
										notification.kind === "story_alert" ? (
											<StoryAlertItem
												key={notification.id}
												notification={notification}
												timeZone={timeZone}
											/>
										) : (
											<PaperNotificationItem
												key={notification.id}
												notification={notification}
												timeZone={timeZone}
											/>
										),
									)}
								</ReadingList>
							)
						}
					</Skeleton>
				)}
			</Stack>
		</PageContainer>
	);
}
