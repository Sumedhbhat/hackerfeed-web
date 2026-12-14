import type { HuggingFacePaperAuthor } from "@hackerfeed/entity-state/papers/huggingface";
import type { hfAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";

export type Author = typeof hfAuthors.$inferSelect;

export const authorId = (hfAuthorId: string) => `demo-author-${hfAuthorId}`;

export const createFrom = (
	{ position: _, ...author }: HuggingFacePaperAuthor,
	fields: Partial<Author> = {},
): Author => ({
	id: authorId(author.hfAuthorId),
	...author,
	...ingestedTimestamps,
	...fields,
});

export const rows: Author[] = [
	...new Map(
		dailyPapers
			.flatMap(({ paper }) => paper.authors)
			.map((author) => [author.hfAuthorId, createFrom(author)]),
	).values(),
];
