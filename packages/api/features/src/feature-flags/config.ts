import type { FeatureFlagName } from "@hackerfeed/entity-state/feature-flags";

export type FeatureFlagDefinition = {
	description: string;
	enabled: boolean;
	enabledForUserIds?: readonly string[];
};

/** Who sees each flag. Its name is declared in entity-state's feature-flags. */
export const featureFlags: Record<FeatureFlagName, FeatureFlagDefinition> = {};
