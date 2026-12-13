import type { hfPapers } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { type DailyPaper, dailyPapers } from "./daily-papers";
import { organizationId } from "./organizations";

export type Paper = typeof hfPapers.$inferSelect;

export const paperId = (arxivId: string) => `demo-paper-${arxivId}`;

/** The stored copy of a daily paper, as ingestion saves it. */
export const createFrom = (
	paper: DailyPaper,
	fields: Partial<Paper> = {},
): Paper => ({
	id: paperId(paper.arxivId),
	arxivId: paper.arxivId,
	organizationId: paper.organization
		? organizationId(paper.organization.id)
		: null,
	title: paper.title,
	summary: paper.summary,
	aiSummary: paper.aiSummary,
	aiSummaryModel: null,
	paperPublishedAt: paper.paperPublishedAt,
	upvotes: paper.upvotes,
	discussionId: `demo-discussion-${paper.arxivId}`,
	projectPage: paper.projectPage,
	githubRepo: paper.githubRepo,
	thumbnailUrl: null,
	withdrawnAt: null,
	...ingestedTimestamps,
	...fields,
});

export const rows: Paper[] = dailyPapers.map((paper) => createFrom(paper));
