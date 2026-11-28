import { oc } from "@orpc/contract";
import { readingDaysInputSchema, readingDaysOutputSchema } from "./models";

export const analyticsContract = {
	readingDays: oc.input(readingDaysInputSchema).output(readingDaysOutputSchema),
};
