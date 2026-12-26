import { Rpc, RpcGroup } from "effect/rpc";
import { PaperNotFound } from "../papers/contract";
import {
	paperViewInputSchema,
	storiesLastViewedInputSchema,
	storiesLastViewedOutputSchema,
	storyViewInputSchema,
} from "./models";

export const viewsRpcs = RpcGroup.make(
	Rpc.make("views.story", { payload: storyViewInputSchema }),
	Rpc.make("views.storiesLastViewed", {
		payload: storiesLastViewedInputSchema,
		success: storiesLastViewedOutputSchema,
	}),
	Rpc.make("views.paper", {
		payload: paperViewInputSchema,
		error: PaperNotFound,
	}),
);
