import { Card } from "@hackerfeed/ui/atoms/Card";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { ToggleButton } from "@hackerfeed/ui/atoms/Toggle";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

/** One source of the feed: on or off, then the options its type has. */
export function SourceCard({
	icon,
	name,
	enabled,
	onEnabledChange,
	children,
}: {
	icon: LucideIcon;
	name: string;
	enabled: boolean;
	onEnabledChange: (enabled: boolean) => void;
	children: ReactNode;
}) {
	const headingId = useId();
	return (
		<Card as="li" aria-labelledby={headingId}>
			<Stack gap="md">
				<Row justify="between" wrap>
					<IconHeading icon={icon} level={4} id={headingId} breakAnywhere>
						{name}
					</IconHeading>
					<ToggleButton
						variant="secondary"
						pressed={enabled}
						onPressedChange={onEnabledChange}
						aria-label={`Show in feed: ${name}`}
					>
						{enabled ? (
							<Eye size={15} aria-hidden="true" />
						) : (
							<EyeOff size={15} aria-hidden="true" />
						)}
						Show in feed
					</ToggleButton>
				</Row>
				{children}
			</Stack>
		</Card>
	);
}
