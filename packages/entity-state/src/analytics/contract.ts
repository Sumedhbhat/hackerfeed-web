import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import { readingDaysInputSchema, readingDaysOutputSchema } from "./models";

export const analyticsRpcs = RpcGroup.make(
	procedure("analytics.readingDays", {
		payload: readingDaysInputSchema,
		success: readingDaysOutputSchema,
	}),
);
