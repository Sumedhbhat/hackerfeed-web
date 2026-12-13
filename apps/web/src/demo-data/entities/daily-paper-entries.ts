import type { hfDailyPaperEntries } from "@hackerfeed/entity-state/tables";
import { DEMO_DATE, ingestedTimestamps } from "../defaults";
import { type DailyPaper, dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type DailyPaperEntry = typeof hfDailyPaperEntries.$inferSelect;

/** `paper`'s place in the demo day's ranking. */
export const createFrom = (
	paper: DailyPaper,
	rank: number,
	fields: Partial<DailyPaperEntry> = {},
): DailyPaperEntry => ({
	id: `${paperId(paper.arxivId)}-entry-${DEMO_DATE}`,
	editionDate: DEMO_DATE,
	paperId: paperId(paper.arxivId),
	entryPublishedAt: paper.entryPublishedAt,
	isAuthorParticipating: paper.isAuthorParticipating,
	rank,
	...ingestedTimestamps,
	...fields,
});

export const rows: DailyPaperEntry[] = dailyPapers.map((paper, index) =>
	createFrom(paper, index + 1),
);
