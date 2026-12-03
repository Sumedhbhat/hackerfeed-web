import { authed } from "@hackerfeed/api-auth";
import { evaluateFeatureFlags } from "./service";

export const featureFlagsController = {
	get: authed.featureFlags.get.handler(({ context }) =>
		evaluateFeatureFlags(context.principal.workosUserId),
	),
};
