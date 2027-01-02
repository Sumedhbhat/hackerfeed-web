import { Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";

export const featureFlagsRpcs = RpcGroup.make(
	procedure("featureFlags.get", {
		success: Schema.Record(Schema.String, Schema.Boolean),
	}),
);
