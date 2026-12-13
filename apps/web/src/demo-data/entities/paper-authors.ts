import type { hfPaperAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { authorId } from "./authors";
import { type DailyPaper, dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type PaperAuthor = typeof hfPaperAuthors.$inferSelect;

/** The `position`th (from 1) author of `paper`. */
export const createFrom = (
	paper: DailyPaper,
	position: number,
	fields: Partial<PaperAuthor> = {},
): PaperAuthor => {
	const name = paper.authors[position - 1];
	return {
		id: `${paperId(paper.arxivId)}-${authorId(name)}`,
		paperId: paperId(paper.arxivId),
		authorId: authorId(name),
		position,
		...ingestedTimestamps,
		...fields,
	};
};

export const rows: PaperAuthor[] = dailyPapers.flatMap((paper) =>
	paper.authors.map((_, index) => createFrom(paper, index + 1)),
);
