import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	favoriteStoriesOutputSchema,
	favoriteStoryIdInputSchema,
	hackerNewsStorySchema,
	importedFavoritesOutputSchema,
	importLocalFavoritesInputSchema,
} from "./models";

export const favoritesContract = {
	list: oc.output(favoriteStoriesOutputSchema),
	add: oc.input(hackerNewsStorySchema).output(hackerNewsStorySchema),
	remove: oc.input(favoriteStoryIdInputSchema).output(z.void()),
	clear: oc.output(z.void()),
	importLocal: oc
		.input(importLocalFavoritesInputSchema)
		.output(importedFavoritesOutputSchema),
};
