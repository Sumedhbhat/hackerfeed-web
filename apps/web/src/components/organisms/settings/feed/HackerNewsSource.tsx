import { hackerNewsViewSchema } from "@hackerfeed/entity-state/feed";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ToggleGroup, ToggleGroupItem } from "@hackerfeed/ui/atoms/Toggle";
import { Newspaper } from "lucide-react";
import { useFeedSettings } from "#/hooks/useFeedSettings";
import { SourceCard } from "./SourceCard";

const VIEWS = {
	top: { name: "Top", help: "Stories on Hacker News' front pages right now." },
	new: { name: "New", help: "Every story as it is posted, before any votes." },
	best: {
		name: "Best",
		help: "The highest-voted stories of the last few days.",
	},
} as const;

export function HackerNewsSource() {
	const { settings, change } = useFeedSettings();

	return (
		<SourceCard
			icon={Newspaper}
			name="Hacker News"
			enabled={settings.hackerNews}
			onEnabledChange={(value) => change({ name: "hackerNews", value })}
		>
			<Stack gap="sm" align="start">
				<Text as="div" id="hacker-news-view-label">
					Default view
				</Text>
				<ToggleGroup
					value={settings.hackerNewsView}
					onValueChange={(value) => change({ name: "hackerNewsView", value })}
					layout="segmented"
					aria-labelledby="hacker-news-view-label"
				>
					{hackerNewsViewSchema.options.map((view) => (
						<ToggleGroupItem key={view} variant="segment" value={view}>
							{VIEWS[view].name}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				<Text tone="soft" size="xs" relaxed>
					{VIEWS[settings.hackerNewsView].help}
				</Text>
			</Stack>
		</SourceCard>
	);
}
