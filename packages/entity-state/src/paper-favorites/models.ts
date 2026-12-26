import { Schema } from "effect";
import { arxivIdSchema, paperPresentationSchema } from "../papers/models";

export const DEFAULT_PAPER_FAVORITES_LIMIT = 20;

export const paperFavoriteInputSchema = Schema.Struct({
	arxivId: arxivIdSchema,
});

export const paperFavoritesListInputSchema = Schema.Struct({
	cursor: Schema.optional(Schema.String.check(Schema.isBetweenLength(1, 512))),
	/** Defaults to {@link DEFAULT_PAPER_FAVORITES_LIMIT}. */
	limit: Schema.optional(
		Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 50 })),
	),
});

export const savedPaperSchema = Schema.Struct({
	...paperPresentationSchema.fields,
	savedAt: Schema.String,
});

export const paperFavoritesListOutputSchema = Schema.Struct({
	items: Schema.mutable(Schema.Array(savedPaperSchema)),
	nextCursor: Schema.NullOr(Schema.String),
});

export type PaperFavoriteInput = typeof paperFavoriteInputSchema.Type;
export type PaperFavoritesListInput = typeof paperFavoritesListInputSchema.Type;
export type PaperFavoritesListOutput =
	typeof paperFavoritesListOutputSchema.Type;
export type SavedPaper = typeof savedPaperSchema.Type;
