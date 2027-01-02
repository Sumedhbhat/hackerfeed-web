import { Schema } from "effect";
import { hackerNewsStorySchema } from "../favorites/models";
import { arxivIdSchema } from "../papers/models";

export const storyViewActionSchema = Schema.Literals([
	"read",
	"discussion_opened",
	"chat_opened",
]);
export type StoryViewAction = typeof storyViewActionSchema.Type;

export const paperViewActionSchema = Schema.Literals(["read", "chat_opened"]);
export type PaperViewAction = typeof paperViewActionSchema.Type;

export const storyViewInputSchema = Schema.Struct({
	action: storyViewActionSchema,
	story: hackerNewsStorySchema,
});

const hnStoryIdSchema = Schema.Int.check(Schema.isGreaterThan(0));

export const storiesLastViewedInputSchema = Schema.Struct({
	hnStoryIds: Schema.Array(hnStoryIdSchema).check(Schema.isMaxLength(50)),
});

const storyLastViewedSchema = Schema.Struct({
	hnStoryId: hnStoryIdSchema,
	lastViewedAt: Schema.Date,
});
export type StoryLastViewed = typeof storyLastViewedSchema.Type;

export const storiesLastViewedOutputSchema = Schema.mutable(
	Schema.Array(storyLastViewedSchema),
);

export const paperViewInputSchema = Schema.Struct({
	action: paperViewActionSchema,
	arxivId: arxivIdSchema,
});
