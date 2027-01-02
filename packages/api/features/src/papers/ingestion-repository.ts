import type { HuggingFaceDailyPaper } from "@hackerfeed/entity-state/papers/huggingface";
import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

export type IngestionCounts = {
	papers: number;
	authors: number;
	organizations: number;
	dailyEntries: number;
};

export type IngestionRun = {
	editionDate: string;
	startedAt: string;
	sourceUrl: string;
};

const entityId = (kind: string, externalId: string) => `${kind}:${externalId}`;

const toBit = (value: boolean) => (value ? 1 : 0);

export class IngestionRepository extends Context.Service<
	IngestionRepository,
	{
		createRun(run: IngestionRun): Effect.Effect<string>;
		persistEdition(
			editionDate: string,
			entries: readonly HuggingFaceDailyPaper[],
			timestamp: string,
		): Effect.Effect<IngestionCounts>;
		finishRunSuccess(
			runId: string,
			finishedAt: string,
			fetchedCount: number,
			counts: IngestionCounts,
		): Effect.Effect<void>;
		finishRunFailed(
			runId: string,
			finishedAt: string,
			errorMessage: string,
		): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/IngestionRepository") {
	static readonly layer = Layer.effect(
		IngestionRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			type Row = Record<string, string | number | null>;

			const upsert = (
				table: string,
				uniqueColumns: string[],
				key: Row,
				values: Row,
				createdAt: string,
			) => sql`
				INSERT INTO ${sql(table)} ${sql.insert({ ...key, ...values, createdAt, updatedAt: createdAt })}
				ON CONFLICT (${sql.csv(uniqueColumns.map((column) => sql`${sql(column)}`))}) DO UPDATE
				SET ${sql.update({ ...values, updatedAt: createdAt })}`;

			const insert = (table: string, values: Row, createdAt: string) => sql`
				INSERT INTO ${sql(table)} ${sql.insert({ id: crypto.randomUUID(), ...values, createdAt, updatedAt: createdAt })}`;

			const finishRun = (runId: string, finishedAt: string, values: Row) => sql`
				UPDATE hf_ingestion_runs
				SET ${sql.update({ ...values, finishedAt, updatedAt: finishedAt })}
				WHERE id = ${runId}`;

			const paperStatements = (
				editionDate: string,
				entry: HuggingFaceDailyPaper,
				timestamp: string,
			) => {
				const { paper } = entry;
				const { organization } = paper;
				const paperId = entityId("paper", paper.arxivId);
				const organizationId =
					organization &&
					entityId("organization", organization.hfOrganizationId);

				return [
					...(organization
						? [
								upsert(
									"hf_organizations",
									["hfOrganizationId"],
									{
										id: organizationId,
										hfOrganizationId: organization.hfOrganizationId,
									},
									{ name: organization.name, fullname: organization.fullname },
									timestamp,
								),
							]
						: []),
					upsert(
						"hf_papers",
						["arxivId"],
						{ id: paperId, arxivId: paper.arxivId },
						{
							organizationId,
							title: paper.title,
							summary: paper.summary,
							aiSummary: paper.aiSummary,
							aiSummaryModel: paper.aiSummaryModel,
							paperPublishedAt: paper.paperPublishedAt,
							upvotes: paper.upvotes,
							discussionId: paper.discussionId,
							projectPage: paper.projectPage,
							githubRepo: paper.githubRepo,
							thumbnailUrl: paper.thumbnailUrl,
							withdrawnAt: paper.withdrawnAt,
						},
						timestamp,
					),
					sql`DELETE FROM hf_paper_authors WHERE paperId = ${paperId}`,
					sql`DELETE FROM hf_paper_keywords WHERE paperId = ${paperId}`,
					...paper.authors.flatMap(({ hfAuthorId, position, ...author }) => {
						const authorId = entityId("author", hfAuthorId);
						return [
							upsert(
								"hf_authors",
								["hfAuthorId"],
								{ id: authorId, hfAuthorId },
								{ ...author, hidden: toBit(author.hidden) },
								timestamp,
							),
							insert(
								"hf_paper_authors",
								{ paperId, authorId, position },
								timestamp,
							),
						];
					}),
					...paper.keywords.map((keyword) =>
						insert("hf_paper_keywords", { paperId, ...keyword }, timestamp),
					),
					upsert(
						"hf_daily_paper_entries",
						["editionDate", "paperId"],
						{ id: crypto.randomUUID(), editionDate, paperId },
						{
							entryPublishedAt: entry.entryPublishedAt,
							isAuthorParticipating: toBit(entry.isAuthorParticipating),
							rank: entry.rank,
						},
						timestamp,
					),
				];
			};

			return {
				createRun: Effect.fn("IngestionRepository.createRun")(function* ({
					editionDate,
					startedAt,
					sourceUrl,
				}) {
					const id = crypto.randomUUID();
					yield* sql`INSERT INTO hf_ingestion_runs ${sql.insert({
						id,
						editionDate,
						status: "running",
						startedAt,
						sourceUrl,
						limitValue: 100,
						sortValue: "publishedAt",
						createdAt: startedAt,
						updatedAt: startedAt,
					})}`;
					return id;
				}, Effect.orDie),

				persistEdition: Effect.fn("IngestionRepository.persistEdition")(
					function* (editionDate, entries, timestamp) {
						// Ranks are unique per edition, so the stored ones move out of the way first.
						const makeRoom = sql`
							UPDATE hf_daily_paper_entries
							SET updatedAt = ${timestamp}, rank = rank + (
								SELECT COALESCE(MAX(rank), 0) + ${entries.length + 1}
								FROM hf_daily_paper_entries
								WHERE editionDate = ${editionDate}
							)
							WHERE editionDate = ${editionDate}`;
						// Its span would carry the text of every statement, hundreds of KB.
						yield* Effect.withTracerEnabled(
							sql.batch([
								makeRoom,
								...entries.flatMap((entry) =>
									paperStatements(editionDate, entry, timestamp),
								),
							]),
							false,
						);

						const papers = entries.map(({ paper }) => paper);
						return {
							papers: entries.length,
							authors: new Set(
								papers.flatMap(({ authors }) =>
									authors.map(({ hfAuthorId }) => hfAuthorId),
								),
							).size,
							organizations: new Set(
								papers.flatMap(({ organization }) =>
									organization ? [organization.hfOrganizationId] : [],
								),
							).size,
							dailyEntries: entries.length,
						};
					},
					Effect.orDie,
				),

				finishRunSuccess: Effect.fn("IngestionRepository.finishRunSuccess")(
					function* (runId, finishedAt, fetchedCount, counts) {
						yield* finishRun(runId, finishedAt, {
							status: "success",
							fetchedCount,
							upsertedPaperCount: counts.papers,
							upsertedAuthorCount: counts.authors,
							upsertedOrganizationCount: counts.organizations,
							upsertedDailyEntryCount: counts.dailyEntries,
						});
					},
					Effect.orDie,
				),

				finishRunFailed: Effect.fn("IngestionRepository.finishRunFailed")(
					function* (runId, finishedAt, errorMessage) {
						yield* finishRun(runId, finishedAt, {
							status: "failed",
							errorMessage,
						});
					},
					Effect.orDie,
				),
			};
		}),
	);
}
