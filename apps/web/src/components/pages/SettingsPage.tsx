import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Panel } from "@hackerfeed/ui/atoms/Panel";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { AppearanceSettings } from "#/components/organisms/settings/AppearanceSettings";
import { CardViewSettings } from "#/components/organisms/settings/CardViewSettings";
import { ChatProviderSettings } from "#/components/organisms/settings/ChatProviderSettings";
import { NotificationSettings } from "#/components/organisms/settings/NotificationSettings";

export function SettingsPage() {
	return (
		<PageContainer spacing="status">
			<Panel width="full">
				<Stack gap="lg">
					<Heading level={1} size="page">
						Settings
					</Heading>
					<AppearanceSettings />
					<CardViewSettings />
					<ChatProviderSettings />
					<NotificationSettings />
				</Stack>
			</Panel>
		</PageContainer>
	);
}
