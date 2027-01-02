import { PaperNotFound } from "@hackerfeed/entity-state/contract";
import { Array as Arr, Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { listOf, rowDecoder } from "../sql";

/** The columns of `hf_papers` that {@link paperRowFields} reads. */
export const PAPER_COLUMNS = `
	hf_papers.id AS paperId,
	hf_papers.arxivId,
	hf_papers.title,
	hf_papers.summary,
	hf_papers.aiSummary,
	hf_papers.paperPublishedAt,
	hf_papers.upvotes,
	hf_papers.projectPage,
	hf_papers.githubRepo`;

export const paperRowFields = {
	paperId: Schema.String,
	arxivId: Schema.String,
	title: Schema.String,
	summary: Schema.String,
	aiSummary: Schema.NullOr(Schema.String),
	paperPublishedAt: Schema.String,
	upvotes: Schema.Int,
	projectPage: Schema.NullOr(Schema.String),
	githubRepo: Schema.NullOr(Schema.String),
};

const editionPaperFields = {
	...paperRowFields,
	rank: Schema.Int,
	entryPublishedAt: Schema.String,
};
const decodeEditionPapers = rowDecoder(editionPaperFields);
const decodeIds = rowDecoder({ id: Schema.String });
const decodeEditionDates = rowDecoder({ editionDate: Schema.String });
const decodeAuthors = rowDecoder({
	paperId: Schema.String,
	name: Schema.String,
});
const decodeKeywords = rowDecoder({
	paperId: Schema.String,
	keyword: Schema.String,
});

type PaperMetadata = { authors: string[]; keywords: string[] };
export type EditionPaper = Schema.Struct.Type<typeof editionPaperFields> &
	PaperMetadata;

export class PaperRepository extends Context.Service<
	PaperRepository,
	{
		getId(arxivId: string): Effect.Effect<string, PaperNotFound>;
		/** The latest successful edition's date, or `requestedDate` if that edition succeeded. */
		findEditionDate(
			requestedDate?: string,
		): Effect.Effect<Option.Option<string>>;
		listEdition(editionDate: string): Effect.Effect<EditionPaper[]>;
		/** Adds each paper's authors and keywords, in order. */
		withMetadata<Paper extends { paperId: string }>(
			papers: readonly Paper[],
		): Effect.Effect<(Paper & PaperMetadata)[]>;
	}
>()("@hackerfeed/api-features/PaperRepository") {
	static readonly layer = Layer.effect(
		PaperRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const withMetadata = Effect.fn("PaperRepository.withMetadata")(function* <
				Paper extends { paperId: string },
			>(papers: readonly Paper[]) {
				if (papers.length === 0) return [];

				const paperIds = listOf(
					sql,
					papers.map(({ paperId }) => paperId),
				);
				const [authorRows, keywordRows] = yield* sql.batch([
					sql`
						SELECT hf_paper_authors.paperId, hf_authors.name
						FROM hf_paper_authors
						INNER JOIN hf_authors ON hf_authors.id = hf_paper_authors.authorId
						WHERE hf_paper_authors.paperId IN ${paperIds} AND NOT hf_authors.hidden
						ORDER BY hf_paper_authors.paperId, hf_paper_authors.position`,
					sql`
						SELECT paperId, keywordNormalized AS keyword
						FROM hf_paper_keywords
						WHERE paperId IN ${paperIds}
						ORDER BY paperId, position`,
				]);
				const authors = Arr.groupBy(
					yield* decodeAuthors(authorRows),
					({ paperId }) => paperId,
				);
				const keywords = Arr.groupBy(
					yield* decodeKeywords(keywordRows),
					({ paperId }) => paperId,
				);

				return papers.map((paper) => ({
					...paper,
					authors: authors[paper.paperId]?.map(({ name }) => name) ?? [],
					keywords:
						keywords[paper.paperId]?.map(({ keyword }) => keyword) ?? [],
				}));
			}, Effect.orDie);

			return {
				getId: Effect.fn("PaperRepository.getId")(function* (arxivId) {
					const [paper] = yield* sql`
						SELECT id FROM hf_papers WHERE arxivId = ${arxivId}`.pipe(
						Effect.flatMap(decodeIds),
						Effect.orDie,
					);
					return paper ? paper.id : yield* new PaperNotFound({ arxivId });
				}),

				findEditionDate: Effect.fn("PaperRepository.findEditionDate")(
					function* (requestedDate) {
						const [run] = yield* decodeEditionDates(
							yield* sql`
							SELECT editionDate FROM hf_ingestion_runs
							WHERE status = 'success'
								AND ${requestedDate ? sql`editionDate = ${requestedDate}` : sql`1 = 1`}
							ORDER BY editionDate DESC, startedAt DESC
							LIMIT 1`,
						);
						return Option.fromUndefinedOr(run?.editionDate);
					},
					Effect.orDie,
				),

				listEdition: Effect.fn("PaperRepository.listEdition")(function* (
					editionDate,
				) {
					const papers = yield* decodeEditionPapers(
						yield* sql`
								SELECT
									${sql.literal(PAPER_COLUMNS)},
									hf_daily_paper_entries.rank,
									hf_daily_paper_entries.entryPublishedAt
								FROM hf_daily_paper_entries
								INNER JOIN hf_papers
									ON hf_papers.id = hf_daily_paper_entries.paperId
								WHERE hf_daily_paper_entries.editionDate = ${editionDate}
								ORDER BY hf_daily_paper_entries.rank`,
					);
					return yield* withMetadata(papers);
				}, Effect.orDie),

				withMetadata,
			};
		}),
	);
}
