import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	paperViewInputSchema,
	storiesLastViewedInputSchema,
	storiesLastViewedOutputSchema,
	storyViewInputSchema,
} from "./models";

export const viewsContract = {
	story: oc.input(storyViewInputSchema).output(z.void()),
	storiesLastViewed: oc
		.input(storiesLastViewedInputSchema)
		.output(storiesLastViewedOutputSchema),
	paper: oc.input(paperViewInputSchema).output(z.void()),
};
