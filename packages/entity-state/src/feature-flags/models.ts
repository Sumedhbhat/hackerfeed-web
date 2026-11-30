/** Every feature flag's name. Its rules live in the backend's config. */
export const featureFlagNames = [] as const;

export type FeatureFlagName = (typeof featureFlagNames)[number];

export type FeatureFlags = Record<FeatureFlagName, boolean>;
