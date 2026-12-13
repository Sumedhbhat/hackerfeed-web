import type { HuggingFaceDailyPaper } from "@hackerfeed/entity-state/papers/huggingface";
import type { hfPapers } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";
import { organizationId } from "./organizations";

export type Paper = typeof hfPapers.$inferSelect;

export const paperId = (arxivId: string) => `demo-paper-${arxivId}`;

/** The stored copy of a daily paper, as ingestion saves it. */
export const createFrom = (
	{ paper }: HuggingFaceDailyPaper,
	fields: Partial<Paper> = {},
): Paper => ({
	id: paperId(paper.arxivId),
	arxivId: paper.arxivId,
	organizationId: paper.organization
		? organizationId(paper.organization.hfOrganizationId)
		: null,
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
	...ingestedTimestamps,
	...fields,
});

export const rows: Paper[] = dailyPapers.map((entry) => createFrom(entry));
