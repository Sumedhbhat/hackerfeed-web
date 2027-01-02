import { Schema } from "effect";

const hnIdSchema = Schema.Int.check(Schema.isGreaterThan(0));

export const hackerNewsStorySchema = Schema.Struct({
	by: Schema.NullOr(Schema.String),
	descendants: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
	id: hnIdSchema,
	kids: Schema.mutable(Schema.Array(hnIdSchema)),
	score: Schema.Int,
	text: Schema.NullOr(Schema.String),
	time: Schema.NullOr(Schema.Int),
	title: Schema.NullOr(Schema.String),
	type: Schema.Literal("story"),
	url: Schema.NullOr(Schema.String),
});

export const isHackerNewsStory = Schema.is(hackerNewsStorySchema);

export const favoriteStoryIdInputSchema = Schema.Struct({
	hnStoryId: hnIdSchema,
});

export const importLocalFavoritesInputSchema = Schema.Struct({
	stories: Schema.mutable(Schema.Array(hackerNewsStorySchema)),
});

export const favoriteStoriesOutputSchema = Schema.mutable(
	Schema.Array(
		Schema.Struct({
			...hackerNewsStorySchema.fields,
			lastViewedAt: Schema.NullOr(Schema.Date),
		}),
	),
);

export const importedFavoritesOutputSchema = Schema.mutable(
	Schema.Array(hackerNewsStorySchema),
);

export type FavoriteStoryInput = typeof hackerNewsStorySchema.Type;
