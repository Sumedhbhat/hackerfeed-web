/** Every feature flag's name. Its rules live in packages/api/features/src/feature-flags/config.ts. */
export const featureFlagNames = ["interestAlerts"] as const;

export type FeatureFlagName = (typeof featureFlagNames)[number];

export type FeatureFlags = Record<FeatureFlagName, boolean>;
