import { Button } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { IconBadge } from "@hackerfeed/ui/atoms/IconBadge";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Panel } from "@hackerfeed/ui/atoms/Panel";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { Rss } from "lucide-react";
import { AddRssFeedForm } from "#/components/organisms/rss/AddRssFeedForm";
import { RssFeedList } from "#/components/organisms/rss/RssFeedList";
import { signIn, useAuthSession } from "#/hooks/useAuthSession";

export function RssFeedsPage() {
	const { user, isLoading } = useAuthSession();

	if (!isLoading && !user) {
		return (
			<PageContainer spacing="status">
				<Panel width="full">
					<Stack gap="md" align="start">
						<IconBadge icon={Rss} tone="soft" size={20} />
						<Heading level={1} size="section">
							RSS feeds
						</Heading>
						<Text tone="soft" relaxed>
							Sign in to follow RSS feeds.
						</Text>
						<Button onClick={() => signIn("/rss")}>Sign in</Button>
					</Stack>
				</Panel>
			</PageContainer>
		);
	}

	return (
		<PageContainer spacing="status">
			<Panel width="full">
				<Stack gap="lg">
					<Stack gap="sm">
						<Heading level={1} size="page">
							RSS feeds
						</Heading>
						<Text tone="soft" relaxed>
							Follow any blog or site with an RSS or Atom feed. Its posts show
							up in the RSS tab on Stories, newest first or grouped by feed.
						</Text>
					</Stack>
					<AddRssFeedForm />
					<RssFeedList />
				</Stack>
			</Panel>
		</PageContainer>
	);
}
