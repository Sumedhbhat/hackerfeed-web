import type { hfDailyPaperEntries } from "@hackerfeed/entity-state/tables";
import { DEMO_DATE, ingestedTimestamps } from "../defaults";
import { dailyPapers } from "../entities/daily-papers";
import { paperId } from "./papers";

type DailyPaperEntry = typeof hfDailyPaperEntries.$inferSelect;

export const dailyPaperEntryRows: DailyPaperEntry[] = dailyPapers.map(
	(entry, index) => ({
		id: `${paperId(entry.arxivId)}-entry-${DEMO_DATE}`,
		editionDate: DEMO_DATE,
		paperId: paperId(entry.arxivId),
		entryPublishedAt: entry.entryPublishedAt,
		isAuthorParticipating: entry.isAuthorParticipating,
		rank: index + 1,
		...ingestedTimestamps,
	}),
);
