import type { hfPaperKeywords } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { type DailyPaper, dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type PaperKeyword = typeof hfPaperKeywords.$inferSelect;

/** The `position`th (from 1) keyword of `paper`. */
export const createFrom = (
	paper: DailyPaper,
	position: number,
	fields: Partial<PaperKeyword> = {},
): PaperKeyword => {
	const keyword = paper.keywords[position - 1];
	return {
		id: `${paperId(paper.arxivId)}-keyword-${position}`,
		paperId: paperId(paper.arxivId),
		keywordOriginal: keyword,
		// The same normalization production ingestion applies.
		keywordNormalized: keyword.trim().toLowerCase().replace(/\s+/g, " "),
		position,
		...ingestedTimestamps,
		...fields,
	};
};

export const rows: PaperKeyword[] = dailyPapers.flatMap((paper) =>
	paper.keywords.map((_, index) => createFrom(paper, index + 1)),
);
