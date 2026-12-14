import type { HuggingFaceDailyPaper } from "@hackerfeed/entity-state/papers/huggingface";
import type { hfDailyPaperEntries } from "@hackerfeed/entity-state/tables";
import { DEMO_DATE, ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";
import { paperId } from "./papers";

export type DailyPaperEntry = typeof hfDailyPaperEntries.$inferSelect;

export const createFrom = (
	entry: HuggingFaceDailyPaper,
	fields: Partial<DailyPaperEntry> = {},
): DailyPaperEntry => ({
	id: `${paperId(entry.paper.arxivId)}-entry-${DEMO_DATE}`,
	editionDate: DEMO_DATE,
	paperId: paperId(entry.paper.arxivId),
	entryPublishedAt: entry.entryPublishedAt,
	isAuthorParticipating: entry.isAuthorParticipating,
	rank: entry.rank,
	...ingestedTimestamps,
	...fields,
});

export const rows: DailyPaperEntry[] = dailyPapers.map((entry) =>
	createFrom(entry),
);
