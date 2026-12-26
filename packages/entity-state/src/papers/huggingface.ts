import { Effect, Schema } from "effect";

export function normalizeKeyword(keyword: string): string {
	return keyword.trim().toLowerCase().replace(/\s+/g, " ");
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z$/;

const nonEmpty = Schema.String.check(Schema.isNonEmpty());
const nullableString = Schema.optional(Schema.NullOr(Schema.String));
const dateTime = Schema.String.check(
	Schema.makeFilter(
		(value) =>
			(ISO_DATE_TIME.test(value) && !Number.isNaN(Date.parse(value))) ||
			"Expected an ISO date-time",
	),
);
const nullableDateTime = Schema.optional(Schema.NullOr(dateTime));

const keywordsSchema = Schema.Array(Schema.String).check(
	Schema.makeFilter((keywords) => {
		const normalized = keywords.map(normalizeKeyword);
		if (normalized.includes(""))
			return "Keyword must not be blank after normalization";
		return (
			new Set(normalized).size === normalized.length ||
			"Keywords must be unique after normalization"
		);
	}),
);

const organizationSchema = Schema.Struct({
	_id: nonEmpty,
	fullname: nullableString,
	name: nonEmpty,
});
const nullableOrganization = Schema.optional(Schema.NullOr(organizationSchema));

const authorSchema = Schema.Struct({
	_id: nonEmpty,
	hidden: Schema.Boolean,
	name: nonEmpty,
	status: nullableString,
	statusLastChangedAt: nullableDateTime,
	user: Schema.optional(
		Schema.NullOr(
			Schema.Struct({
				_id: nonEmpty,
				avatarUrl: nullableString,
				fullname: nullableString,
				name: nullableString,
				user: nullableString,
			}),
		),
	),
});

const paperSchema = Schema.Struct({
	ai_keywords: Schema.optional(keywordsSchema),
	ai_summary: nullableString,
	ai_summary_model: nullableString,
	authors: Schema.Array(authorSchema),
	discussionId: nonEmpty,
	githubRepo: nullableString,
	id: nonEmpty,
	organization: nullableOrganization,
	projectPage: nullableString,
	publishedAt: dateTime,
	summary: Schema.String,
	title: nonEmpty,
	upvotes: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
	withdrawnAt: nullableDateTime,
});

const dailyPapersResponseSchema = Schema.Array(
	Schema.Struct({
		isAuthorParticipating: Schema.Boolean,
		organization: nullableOrganization,
		paper: paperSchema,
		publishedAt: dateTime,
		summary: Schema.String,
		thumbnail: nullableString,
		title: nonEmpty,
	}),
).check(Schema.isMaxLength(100));

export type HuggingFaceOrganization = {
	hfOrganizationId: string;
	name: string;
	fullname: string | null;
};

export type HuggingFacePaperAuthor = {
	hfAuthorId: string;
	name: string;
	hidden: boolean;
	status: string | null;
	statusLastChangedAt: string | null;
	hfUserId: string | null;
	hfUsername: string | null;
	hfFullname: string | null;
	avatarUrl: string | null;
	position: number;
};

export type HuggingFacePaperKeyword = {
	keywordOriginal: string;
	keywordNormalized: string;
	position: number;
};

export type HuggingFaceDailyPaper = {
	rank: number;
	entryPublishedAt: string;
	isAuthorParticipating: boolean;
	paper: {
		arxivId: string;
		title: string;
		summary: string;
		aiSummary: string | null;
		aiSummaryModel: string | null;
		paperPublishedAt: string;
		upvotes: number;
		discussionId: string;
		projectPage: string | null;
		githubRepo: string | null;
		thumbnailUrl: string | null;
		withdrawnAt: string | null;
		organization: HuggingFaceOrganization | null;
		authors: HuggingFacePaperAuthor[];
		keywords: HuggingFacePaperKeyword[];
	};
};

function nullable(value: string | null | undefined): string | null {
	return value ?? null;
}

const toDailyPapers = (
	entries: typeof dailyPapersResponseSchema.Type,
): HuggingFaceDailyPaper[] =>
	entries.map((entry, index) => {
		const paper = entry.paper;
		const organization = paper.organization ?? entry.organization;

		return {
			entryPublishedAt: entry.publishedAt,
			isAuthorParticipating: entry.isAuthorParticipating,
			paper: {
				aiSummary: nullable(paper.ai_summary),
				aiSummaryModel: nullable(paper.ai_summary_model),
				arxivId: paper.id,
				authors: paper.authors.map((author, authorIndex) => ({
					avatarUrl: nullable(author.user?.avatarUrl),
					hfAuthorId: author._id,
					hfFullname: nullable(author.user?.fullname),
					hfUserId: nullable(author.user?._id),
					hfUsername: nullable(author.user?.user ?? author.user?.name),
					hidden: author.hidden,
					name: author.name,
					position: authorIndex + 1,
					status: nullable(author.status),
					statusLastChangedAt: nullable(author.statusLastChangedAt),
				})),
				discussionId: paper.discussionId,
				githubRepo: nullable(paper.githubRepo),
				keywords: (paper.ai_keywords ?? []).map((keyword, keywordIndex) => ({
					keywordNormalized: normalizeKeyword(keyword),
					keywordOriginal: keyword,
					position: keywordIndex + 1,
				})),
				organization: organization
					? {
							fullname: nullable(organization.fullname),
							hfOrganizationId: organization._id,
							name: organization.name,
						}
					: null,
				paperPublishedAt: paper.publishedAt,
				projectPage: nullable(paper.projectPage),
				summary: paper.summary,
				thumbnailUrl: nullable(entry.thumbnail),
				title: paper.title,
				upvotes: paper.upvotes,
				withdrawnAt: nullable(paper.withdrawnAt),
			},
			rank: index + 1,
		};
	});

/** Hugging Face's response as our own records, in its order; fails on anything it can't read. */
export const decodeHuggingFaceDailyPapers = (payload: unknown) =>
	Schema.decodeUnknownEffect(dailyPapersResponseSchema)(payload).pipe(
		Effect.map(toDailyPapers),
	);
