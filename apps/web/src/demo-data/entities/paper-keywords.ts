import type {
	HuggingFaceDailyPaper,
	HuggingFacePaperKeyword,
} from "@hackerfeed/entity-state/papers/huggingface";
import type { hfPaperKeywords } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type PaperKeyword = typeof hfPaperKeywords.$inferSelect;

export const createFrom = (
	{ paper }: HuggingFaceDailyPaper,
	keyword: HuggingFacePaperKeyword,
	fields: Partial<PaperKeyword> = {},
): PaperKeyword => ({
	id: `${paperId(paper.arxivId)}-keyword-${keyword.position}`,
	paperId: paperId(paper.arxivId),
	...keyword,
	...ingestedTimestamps,
	...fields,
});

export const rows: PaperKeyword[] = dailyPapers.flatMap((entry) =>
	entry.paper.keywords.map((keyword) => createFrom(entry, keyword)),
);
