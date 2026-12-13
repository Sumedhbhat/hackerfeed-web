import type {
	HuggingFaceDailyPaper,
	HuggingFacePaperAuthor,
} from "@hackerfeed/entity-state/papers/huggingface";
import type { hfPaperAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { authorId } from "./authors";
import { dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type PaperAuthor = typeof hfPaperAuthors.$inferSelect;

export const createFrom = (
	{ paper }: HuggingFaceDailyPaper,
	author: HuggingFacePaperAuthor,
	fields: Partial<PaperAuthor> = {},
): PaperAuthor => ({
	id: `${paperId(paper.arxivId)}-${authorId(author.hfAuthorId)}`,
	paperId: paperId(paper.arxivId),
	authorId: authorId(author.hfAuthorId),
	position: author.position,
	...ingestedTimestamps,
	...fields,
});

export const rows: PaperAuthor[] = dailyPapers.flatMap((entry) =>
	entry.paper.authors.map((author) => createFrom(entry, author)),
);
