import type { hfPaperKeywords } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "../entities/daily-papers";
import { paperId } from "./papers";

type PaperKeyword = typeof hfPaperKeywords.$inferSelect;

export const paperKeywordRows: PaperKeyword[] = dailyPapers.flatMap((paper) =>
	paper.keywords.map((keyword, index) => ({
		id: `${paperId(paper.arxivId)}-keyword-${index + 1}`,
		paperId: paperId(paper.arxivId),
		keywordOriginal: keyword,
		// The same normalization production ingestion applies.
		keywordNormalized: keyword.trim().toLowerCase().replace(/\s+/g, " "),
		position: index + 1,
		...ingestedTimestamps,
	})),
);
