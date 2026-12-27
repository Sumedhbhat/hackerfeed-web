import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import { PaperNotFound } from "../papers/contract";
import {
	paperViewInputSchema,
	storiesLastViewedInputSchema,
	storiesLastViewedOutputSchema,
	storyViewInputSchema,
} from "./models";

export const viewsRpcs = RpcGroup.make(
	procedure("views.story", { payload: storyViewInputSchema }),
	procedure("views.storiesLastViewed", {
		payload: storiesLastViewedInputSchema,
		success: storiesLastViewedOutputSchema,
	}),
	procedure("views.paper", {
		payload: paperViewInputSchema,
		error: PaperNotFound,
	}),
);
