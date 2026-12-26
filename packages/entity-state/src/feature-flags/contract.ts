import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const featureFlagsRpcs = RpcGroup.make(
	Rpc.make("featureFlags.get", {
		success: Schema.Record(Schema.String, Schema.Boolean),
	}),
);
