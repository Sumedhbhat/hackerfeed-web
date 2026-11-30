import type {
	FeatureFlagName,
	FeatureFlags,
} from "@hackerfeed/entity-state/feature-flags";
import type { AuthenticatedWorkosUser } from "../auth/current-user";
import { type FeatureFlagDefinition, featureFlags } from "./config";

type FeatureFlagConfig = Record<FeatureFlagName, FeatureFlagDefinition>;

function isEnabled(
	flag: FeatureFlagDefinition,
	user: AuthenticatedWorkosUser | null,
): boolean {
	if (flag.enabled) return true;
	return user !== null && !!flag.enabledForUserIds?.includes(user.workosUserId);
}

export function isFeatureEnabled(
	name: FeatureFlagName,
	user: AuthenticatedWorkosUser | null,
	config: FeatureFlagConfig = featureFlags,
): boolean {
	return isEnabled(config[name], user);
}

export function evaluateFeatureFlags(
	user: AuthenticatedWorkosUser | null,
	config: FeatureFlagConfig = featureFlags,
): FeatureFlags {
	return Object.fromEntries(
		Object.entries<FeatureFlagDefinition>(config).map(([name, flag]) => [
			name,
			isEnabled(flag, user),
		]),
	) as FeatureFlags;
}
