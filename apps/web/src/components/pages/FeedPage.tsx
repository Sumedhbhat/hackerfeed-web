import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { SlidersHorizontal } from "lucide-react";
import { FeedPane } from "#/components/organisms/feed/FeedPane";

export function FeedPage() {
	return (
		<PageContainer>
			<Stack gap="lg">
				<PageHeader title="Stories">
					<ButtonLink to="/settings" variant="secondary">
						<Icon icon={SlidersHorizontal} />
						Feed settings
					</ButtonLink>
				</PageHeader>
				<FeedPane />
			</Stack>
		</PageContainer>
	);
}
