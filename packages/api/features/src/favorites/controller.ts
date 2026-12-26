import { CurrentReader } from "@hackerfeed/api-auth";
import { favoritesRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { FavoriteRepository } from "./repository";

export const favoritesController = favoritesRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const favorites = yield* FavoriteRepository;

			return favoritesRpcs.of({
				"favorites.list": () => favorites.list(appUserId),
				"favorites.add": (story) =>
					Effect.as(favorites.add(appUserId, story), story),
				"favorites.remove": ({ hnStoryId }) =>
					favorites.remove(appUserId, hnStoryId),
				"favorites.clear": () => favorites.clear(appUserId),
				"favorites.importLocal": ({ stories }) =>
					Effect.as(favorites.importLocal(appUserId, stories), stories),
			});
		}),
	)
	.pipe(Layer.provide(FavoriteRepository.layer));
