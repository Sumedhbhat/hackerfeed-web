import { CurrentReader } from "@hackerfeed/api-auth";
import { paperFavoritesRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { PaperFavoriteService } from "./service";

export const paperFavoritesController = paperFavoritesRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const favorites = yield* PaperFavoriteService;

			return paperFavoritesRpcs.of({
				"paperFavorites.list": (page) => favorites.list(appUserId, page),
				"paperFavorites.add": (paper) =>
					Effect.as(favorites.add(appUserId, paper.arxivId), paper),
				"paperFavorites.remove": ({ arxivId }) =>
					favorites.remove(appUserId, arxivId),
				"paperFavorites.clear": () => favorites.clear(appUserId),
			});
		}),
	)
	.pipe(Layer.provide(PaperFavoriteService.layer));
