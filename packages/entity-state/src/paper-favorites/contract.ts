import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	paperFavoriteInputSchema,
	paperFavoritesListInputSchema,
	paperFavoritesListOutputSchema,
} from "./models";

export const paperFavoritesContract = {
	list: oc
		.input(paperFavoritesListInputSchema)
		.output(paperFavoritesListOutputSchema),
	add: oc.input(paperFavoriteInputSchema).output(paperFavoriteInputSchema),
	remove: oc.input(paperFavoriteInputSchema).output(z.void()),
	clear: oc.output(z.void()),
};
