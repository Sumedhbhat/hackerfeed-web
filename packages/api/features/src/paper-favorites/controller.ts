import { authed } from "@hackerfeed/api-auth";
import { createPaperFavoriteService } from "./service";

export const paperFavoritesController = {
	list: authed.paperFavorites.list.handler(({ context, input }) =>
		createPaperFavoriteService(context.database).listFavorites(
			context.principal.appUserId,
			input,
		),
	),
	add: authed.paperFavorites.add.handler(async ({ context, input }) => {
		await createPaperFavoriteService(context.database).addFavorite(
			context.principal.appUserId,
			input.arxivId,
		);
		return input;
	}),
	remove: authed.paperFavorites.remove.handler(({ context, input }) =>
		createPaperFavoriteService(context.database).removeFavorite(
			context.principal.appUserId,
			input.arxivId,
		),
	),
	clear: authed.paperFavorites.clear.handler(({ context }) =>
		createPaperFavoriteService(context.database).clearFavorites(
			context.principal.appUserId,
		),
	),
};
