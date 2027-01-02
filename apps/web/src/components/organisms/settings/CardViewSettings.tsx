import { Button } from "@hackerfeed/ui/atoms/Button";
import { PanelSection } from "@hackerfeed/ui/atoms/PanelSection";
import { Skeleton, SkeletonGroup } from "@hackerfeed/ui/atoms/Skeleton";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ToggleGroup, ToggleGroupItem } from "@hackerfeed/ui/atoms/Toggle";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { GalleryVerticalEnd } from "lucide-react";
import { useCardView } from "#/hooks/useCardView";

export function CardViewSettings() {
	const { cardView, setCardView, isError, refetch } = useCardView();

	return (
		<PanelSection aria-labelledby="card-view-heading">
			<Stack gap="md" align="start">
				<Stack gap="sm">
					<IconHeading icon={GalleryVerticalEnd} id="card-view-heading">
						Card view
					</IconHeading>
					<Text tone="soft" relaxed>
						Adds a List / Cards switch to Stories. Cards show one story at a
						time: swipe right to save it, left to skip it, or up to read it.
					</Text>
				</Stack>
				{cardView !== undefined ? (
					<ToggleGroup
						value={cardView ? "on" : "off"}
						onValueChange={(value) => setCardView(value === "on")}
						layout="segmented"
						aria-labelledby="card-view-heading"
					>
						<ToggleGroupItem variant="segment" value="off">
							Off
						</ToggleGroupItem>
						<ToggleGroupItem variant="segment" value="on">
							On
						</ToggleGroupItem>
					</ToggleGroup>
				) : isError ? (
					<InlineNotice
						message="Couldn't load your card view setting."
						action={
							<Button variant="secondary" onClick={() => refetch()}>
								Try again
							</Button>
						}
					/>
				) : (
					<SkeletonGroup>
						<Skeleton width="7rem" height="control" />
					</SkeletonGroup>
				)}
			</Stack>
		</PanelSection>
	);
}
