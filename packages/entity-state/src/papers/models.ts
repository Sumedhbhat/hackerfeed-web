import { Schema } from "effect";
import { trimmed } from "../strings";

const editionDateSchema = Schema.String.check(
	Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/, {
		message: "Expected a YYYY-MM-DD date",
	}),
);

export const arxivIdSchema = trimmed(
	Schema.String.check(
		Schema.isMaxLength(100),
		Schema.isPattern(
			/^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z-]+)*\/\d{7})(?:v\d+)?$/i,
			{ message: "Expected a valid arXiv ID" },
		),
	),
);

const httpsUrlSchema = Schema.String.check(
	Schema.makeFilter(
		(value) =>
			(value.startsWith("https://") && URL.canParse(value)) ||
			"Expected an HTTPS URL",
	),
);

const countSchema = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const positiveSchema = Schema.Int.check(Schema.isGreaterThan(0));
const stringsSchema = Schema.mutable(Schema.Array(Schema.String));

export const paperEditionInputSchema = Schema.Struct({
	editionDate: Schema.optional(editionDateSchema),
});

export const paperPresentationSchema = Schema.Struct({
	abstract: Schema.NullOr(Schema.String),
	arxivId: arxivIdSchema,
	authors: stringsSchema,
	githubRepo: Schema.NullOr(httpsUrlSchema),
	keywords: stringsSchema,
	paperPublishedAt: Schema.String,
	paperUrl: httpsUrlSchema,
	projectPage: Schema.NullOr(httpsUrlSchema),
	summary: Schema.String,
	title: Schema.String,
	upvotes: countSchema,
});

export const editionPaperSchema = Schema.Struct({
	...paperPresentationSchema.fields,
	entryPublishedAt: Schema.String,
	rank: positiveSchema,
});

const popularKeywordSchema = Schema.Struct({
	keyword: Schema.String,
	paperCount: positiveSchema,
	totalUpvotes: countSchema,
});

export const paperEditionOutputSchema = Schema.Struct({
	editionDate: Schema.NullOr(editionDateSchema),
	papers: Schema.mutable(Schema.Array(editionPaperSchema)),
	popularKeywords: Schema.mutable(Schema.Array(popularKeywordSchema)),
});

export type PaperEdition = typeof paperEditionOutputSchema.Type;
export type PaperEditionInput = typeof paperEditionInputSchema.Type;
export type PaperFeedPaper = typeof editionPaperSchema.Type;
export type PopularPaperKeyword = typeof popularKeywordSchema.Type;
