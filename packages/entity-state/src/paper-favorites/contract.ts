import { ErrorReporter, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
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
	Rpc.make("paperFavorites.list", {
		payload: paperFavoritesListInputSchema,
		success: paperFavoritesListOutputSchema,
		error: InvalidPaperFavoritesCursor,
	}),
	Rpc.make("paperFavorites.add", {
		payload: paperFavoriteInputSchema,
		success: paperFavoriteInputSchema,
		error: PaperNotFound,
	}),
	Rpc.make("paperFavorites.remove", { payload: paperFavoriteInputSchema }),
	Rpc.make("paperFavorites.clear"),
);
