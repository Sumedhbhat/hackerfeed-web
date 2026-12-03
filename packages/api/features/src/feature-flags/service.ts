import type {
	FeatureFlagName,
	FeatureFlags,
} from "@hackerfeed/entity-state/feature-flags";
import { type FeatureFlagDefinition, featureFlags } from "./config";

type FeatureFlagConfig = Record<FeatureFlagName, FeatureFlagDefinition>;

function isEnabled(flag: FeatureFlagDefinition, workosUserId: string): boolean {
	return flag.enabled || !!flag.enabledForUserIds?.includes(workosUserId);
}

export function isFeatureEnabled(
	name: FeatureFlagName,
	workosUserId: string,
	config: FeatureFlagConfig = featureFlags,
): boolean {
	return isEnabled(config[name], workosUserId);
}

export function evaluateFeatureFlags(
	workosUserId: string,
	config: FeatureFlagConfig = featureFlags,
): FeatureFlags {
	return Object.fromEntries(
		Object.entries<FeatureFlagDefinition>(config).map(([name, flag]) => [
			name,
			isEnabled(flag, workosUserId),
		]),
	) as FeatureFlags;
}
