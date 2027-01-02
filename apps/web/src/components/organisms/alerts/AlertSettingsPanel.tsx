import {
	type AlertSensitivity,
	type AlertSettings,
	alertSensitivities,
	SENSITIVITY_MIN_POINTS,
} from "@hackerfeed/entity-state/interest-alerts";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ToggleGroup, ToggleGroupItem } from "@hackerfeed/ui/atoms/Toggle";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { BellRing, Gauge, Inbox } from "lucide-react";
import { useInterestAlertActions } from "#/hooks/useInterestAlerts";
import { formatStoryAge } from "#/lib/hacker-news/display";

const SENSITIVITY_LABEL: Record<AlertSensitivity, string> = {
	focused: "Only big stories",
	balanced: "Popular stories",
	broad: "Anything rising",
};

const DAILY_LIMITS = ["1", "3", "5", "10"] as const;

export function AlertSettingsPanel({ settings }: { settings: AlertSettings }) {
	const { updateSettings } = useInterestAlertActions();
	const save = updateSettings.mutate;
	const checked = settings.lastCheckedAt
		? formatStoryAge(Math.floor(settings.lastCheckedAt.getTime() / 1000))
		: null;

	return (
		<Stack gap="lg">
			<Stack gap="sm" align="start">
				<IconHeading icon={BellRing} id="alerts-on-heading">
					Alerts
				</IconHeading>
				<Text tone="soft" relaxed>
					HackerFeed checks Hacker News every 30 minutes and alerts you when a
					story on a topic you follow takes off. Nothing changes in your feeds.
				</Text>
				<ToggleGroup
					value={settings.enabled ? "on" : "off"}
					onValueChange={(value) => save({ enabled: value === "on" })}
					layout="segmented"
					aria-labelledby="alerts-on-heading"
				>
					<ToggleGroupItem variant="segment" value="off">
						Off
					</ToggleGroupItem>
					<ToggleGroupItem variant="segment" value="on">
						On
					</ToggleGroupItem>
				</ToggleGroup>
				{settings.enabled ? (
					<Text size="xs" tone="faint" aria-live="polite">
						{checked
							? `Last checked ${checked.toLowerCase()}.`
							: "First check within 30 minutes."}
					</Text>
				) : null}
			</Stack>
			<Stack gap="sm" align="start">
				<IconHeading icon={Gauge} level={3} id="alerts-sensitivity-heading">
					When to alert
				</IconHeading>
				<ToggleGroup
					value={settings.sensitivity}
					onValueChange={(sensitivity) => save({ sensitivity })}
					layout="segmented"
					aria-labelledby="alerts-sensitivity-heading"
				>
					{alertSensitivities.map((sensitivity) => (
						<ToggleGroupItem
							key={sensitivity}
							variant="segment"
							value={sensitivity}
						>
							{SENSITIVITY_LABEL[sensitivity]}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				<Text size="xs" tone="faint">
					At {SENSITIVITY_MIN_POINTS[settings.sensitivity]}+ points.
				</Text>
			</Stack>
			<Stack gap="sm" align="start">
				<IconHeading icon={Inbox} level={3} id="alerts-limit-heading">
					At most per day
				</IconHeading>
				<ToggleGroup
					value={String(settings.dailyLimit)}
					onValueChange={(limit) => save({ dailyLimit: Number(limit) })}
					layout="segmented"
					aria-labelledby="alerts-limit-heading"
				>
					{DAILY_LIMITS.map((limit) => (
						<ToggleGroupItem key={limit} variant="segment" value={limit}>
							{limit}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</Stack>
		</Stack>
	);
}
