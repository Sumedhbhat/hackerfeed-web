import type { FeatureFlags } from "@hackerfeed/entity-state/feature-flags";
import { getApiClient } from "#/lib/rpc/client";

export type {
	FeatureFlagName,
	FeatureFlags,
} from "@hackerfeed/entity-state/feature-flags";

export function fetchFeatureFlags(): Promise<Partial<FeatureFlags>> {
	return getApiClient().featureFlags.get();
}
