import { Skeleton } from "@autoskeleton/react";
import { Button, ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { IconBadge } from "@hackerfeed/ui/atoms/IconBadge";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Panel } from "@hackerfeed/ui/atoms/Panel";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ProfileSummary } from "@hackerfeed/ui/molecules/ProfileSummary";
import { ChartColumn, Settings, User } from "lucide-react";
import { signIn, useAuthSession } from "#/hooks/useAuthSession";
import {
	SESSION_USER_PLACEHOLDER,
	sessionUserInitials,
	sessionUserName,
} from "#/lib/auth/session-user";

export function ProfilePage() {
	const { user, isLoading } = useAuthSession();

	if (!isLoading && !user) {
		return (
			<PageContainer spacing="status">
				<Panel width="full">
					<Stack gap="md" align="start">
						<IconBadge icon={User} tone="soft" size={20} />
						<Heading level={1} size="section">
							Profile
						</Heading>
						<Text tone="soft" relaxed>
							Sign in to view your HackerFeed profile.
						</Text>
						<Button onClick={() => signIn("/profile")}>Sign in</Button>
					</Stack>
				</Panel>
			</PageContainer>
		);
	}

	return (
		<PageContainer spacing="status">
			<Skeleton data={user} placeholder={SESSION_USER_PLACEHOLDER}>
				{(shown) => (
					<Panel width="full">
						<Stack gap="lg">
							<ProfileSummary
								name={sessionUserName(shown)}
								email={shown.email}
								imageUrl={shown.profilePictureUrl}
								initials={sessionUserInitials(shown)}
							/>

							<Row wrap>
								<ButtonLink to="/analytics" variant="secondary">
									<ChartColumn size={15} aria-hidden="true" />
									Analytics
								</ButtonLink>
								<ButtonLink to="/settings" variant="secondary">
									<Settings size={15} aria-hidden="true" />
									Settings
								</ButtonLink>
							</Row>
						</Stack>
					</Panel>
				)}
			</Skeleton>
		</PageContainer>
	);
}
