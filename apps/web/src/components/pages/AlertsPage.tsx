import { Skeleton } from "@autoskeleton/react";
import type { InterestOverview } from "@hackerfeed/entity-state/interest-alerts";
import { Button, ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Panel } from "@hackerfeed/ui/atoms/Panel";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { Navigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { AlertSettingsPanel } from "#/components/organisms/alerts/AlertSettingsPanel";
import { InterestTopicsPanel } from "#/components/organisms/alerts/InterestTopicsPanel";
import { useFeatureFlag } from "#/hooks/useFeatureFlags";
import { useInterestOverview } from "#/hooks/useInterestAlerts";

const PLACEHOLDER: InterestOverview = {
	settings: {
		enabled: true,
		sensitivity: "balanced",
		dailyLimit: 3,
		lastCheckedAt: null,
	},
	topics: ["a", "b"].map((id) => ({
		id,
		label: "machine learning",
		kind: "term",
		status: "followed",
		alertsSent: 0,
		alertsOpened: 0,
	})),
	suggestions: [],
};

function AlertControls() {
	const overview = useInterestOverview();
	if (!overview.data && overview.isError) {
		return (
			<EmptyState
				headingSize="section"
				title="Couldn't load your alerts"
				description="Check your connection and try again."
				action={
					<Button variant="secondary" onClick={() => overview.refetch()}>
						Try again
					</Button>
				}
			/>
		);
	}
	return (
		<Skeleton
			data={overview.data}
			placeholder={PLACEHOLDER}
			label="Loading alerts"
		>
			{({ settings, topics, suggestions }) => (
				<Stack gap="section">
					<Panel>
						<AlertSettingsPanel settings={settings} />
					</Panel>
					<Panel>
						<InterestTopicsPanel topics={topics} suggestions={suggestions} />
					</Panel>
				</Stack>
			)}
		</Skeleton>
	);
}

export function AlertsPage() {
	const enabled = useFeatureFlag("interestAlerts");
	if (!enabled) return <Navigate to="/" replace />;

	return (
		<PageContainer>
			<Stack gap="section">
				<PageHeader
					title="Story alerts"
					description="Get a notification when a story on a topic you follow takes off on Hacker News."
				>
					<ButtonLink to="/notifications" variant="secondary">
						<Bell size={15} aria-hidden="true" />
						Notifications
					</ButtonLink>
				</PageHeader>
				<AlertControls />
			</Stack>
		</PageContainer>
	);
}
