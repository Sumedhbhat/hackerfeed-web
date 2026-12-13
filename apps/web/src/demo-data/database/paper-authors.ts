import type { hfPaperAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "../entities/daily-papers";
import { authorId } from "./authors";
import { paperId } from "./papers";

type PaperAuthor = typeof hfPaperAuthors.$inferSelect;

export const paperAuthorRows: PaperAuthor[] = dailyPapers.flatMap((paper) =>
	paper.authors.map((name, index) => ({
		id: `${paperId(paper.arxivId)}-${authorId(name)}`,
		paperId: paperId(paper.arxivId),
		authorId: authorId(name),
		position: index + 1,
		...ingestedTimestamps,
	})),
);
