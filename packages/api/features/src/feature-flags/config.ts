import type { FeatureFlagName } from "@hackerfeed/entity-state/feature-flags";

export type FeatureFlagDefinition = {
	description: string;
	enabled: boolean;
	enabledForUserIds?: readonly string[];
};

/** Who sees each flag. Its name is declared in entity-state's feature-flags. */
export const featureFlags: Record<FeatureFlagName, FeatureFlagDefinition> = {
	interestAlerts: {
		description:
			"Alerts page, header bell, interestAlerts.* procedures and the alerts job. Off while the owner tries it.",
		enabled: false,
		enabledForUserIds: [
			// Sumedh (owner)
			"user_01KMAG1XD0RRMN9HDC4D056X22",
			// The demo reader in PR previews
			"demo-workos-user",
		],
	},
};
