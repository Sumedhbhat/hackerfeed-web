import { Rpc, RpcGroup } from "effect/rpc";
import { readingDaysInputSchema, readingDaysOutputSchema } from "./models";

export const analyticsRpcs = RpcGroup.make(
	Rpc.make("analytics.readingDays", {
		payload: readingDaysInputSchema,
		success: readingDaysOutputSchema,
	}),
);
