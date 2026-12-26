import { Rpc, RpcGroup } from "effect/rpc";
import {
	favoriteStoriesOutputSchema,
	favoriteStoryIdInputSchema,
	hackerNewsStorySchema,
	importedFavoritesOutputSchema,
	importLocalFavoritesInputSchema,
} from "./models";

export const favoritesRpcs = RpcGroup.make(
	Rpc.make("favorites.list", { success: favoriteStoriesOutputSchema }),
	Rpc.make("favorites.add", {
		payload: hackerNewsStorySchema,
		success: hackerNewsStorySchema,
	}),
	Rpc.make("favorites.remove", { payload: favoriteStoryIdInputSchema }),
	Rpc.make("favorites.clear"),
	Rpc.make("favorites.importLocal", {
		payload: importLocalFavoritesInputSchema,
		success: importedFavoritesOutputSchema,
	}),
);
