import { CurrentReader } from "@hackerfeed/api-auth";
import { featureFlagsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect } from "effect";
import { evaluateFeatureFlags } from "./service";

export const featureFlagsController = featureFlagsRpcs.toLayer(
	Effect.gen(function* () {
		const { workosUserId } = yield* CurrentReader;

		return featureFlagsRpcs.of({
			"featureFlags.get": () =>
				Effect.sync(() => evaluateFeatureFlags(workosUserId)),
		});
	}),
);
