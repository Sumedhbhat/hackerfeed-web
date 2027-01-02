import { ErrorReporter, Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import { PaperNotFound } from "../papers/contract";
import {
	paperFavoriteInputSchema,
	paperFavoritesListInputSchema,
	paperFavoritesListOutputSchema,
} from "./models";

export class InvalidPaperFavoritesCursor extends Schema.TaggedError<InvalidPaperFavoritesCursor>()(
	"InvalidPaperFavoritesCursor",
	{},
) {
	readonly [ErrorReporter.ignore] = true;
}

export const paperFavoritesRpcs = RpcGroup.make(
	procedure("paperFavorites.list", {
		payload: paperFavoritesListInputSchema,
		success: paperFavoritesListOutputSchema,
		error: InvalidPaperFavoritesCursor,
	}),
	procedure("paperFavorites.add", {
		payload: paperFavoriteInputSchema,
		success: paperFavoriteInputSchema,
		error: PaperNotFound,
	}),
	procedure("paperFavorites.remove", { payload: paperFavoriteInputSchema }),
	procedure("paperFavorites.clear"),
);
