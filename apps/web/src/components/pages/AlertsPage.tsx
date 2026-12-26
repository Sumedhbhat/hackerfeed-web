import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Panel } from "@hackerfeed/ui/atoms/Panel";
import { Skeleton, SkeletonGroup } from "@hackerfeed/ui/atoms/Skeleton";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { Navigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { AlertSettingsPanel } from "#/components/organisms/alerts/AlertSettingsPanel";
import { InterestTopicsPanel } from "#/components/organisms/alerts/InterestTopicsPanel";
import { useFeatureFlag } from "#/hooks/useFeatureFlags";
import { useInterestOverview } from "#/hooks/useInterestAlerts";

function AlertControls() {
	const overview = useInterestOverview();
	if (!overview.data) {
		return (
			<SkeletonGroup>
				<Stack gap="section">
					<Skeleton height="block" shape="block" />
					<Skeleton height="block" shape="block" />
				</Stack>
			</SkeletonGroup>
		);
	}
	return (
		<>
			<Panel>
				<AlertSettingsPanel settings={overview.data.settings} />
			</Panel>
			<Panel>
				<InterestTopicsPanel
					topics={overview.data.topics}
					suggestions={overview.data.suggestions}
				/>
			</Panel>
		</>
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
