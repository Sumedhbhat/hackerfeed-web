import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import {
	favoriteStoriesOutputSchema,
	favoriteStoryIdInputSchema,
	hackerNewsStorySchema,
	importedFavoritesOutputSchema,
	importLocalFavoritesInputSchema,
} from "./models";

export const favoritesRpcs = RpcGroup.make(
	procedure("favorites.list", { success: favoriteStoriesOutputSchema }),
	procedure("favorites.add", {
		payload: hackerNewsStorySchema,
		success: hackerNewsStorySchema,
	}),
	procedure("favorites.remove", { payload: favoriteStoryIdInputSchema }),
	procedure("favorites.clear"),
	procedure("favorites.importLocal", {
		payload: importLocalFavoritesInputSchema,
		success: importedFavoritesOutputSchema,
	}),
);
