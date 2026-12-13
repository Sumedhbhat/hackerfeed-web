import type { hfIngestionRuns } from "@hackerfeed/entity-state/tables";
import { DEMO_DATE, INGESTED_AT, ingestedTimestamps, isoAt } from "../defaults";
import * as authors from "./authors";
import * as dailyPaperEntries from "./daily-paper-entries";
import * as organizations from "./organizations";
import * as papers from "./papers";

export type IngestionRun = typeof hfIngestionRuns.$inferSelect;

/** The demo day's successful run, counting the rows it wrote. */
export const demoRun: IngestionRun = {
	id: `demo-ingestion-run-${DEMO_DATE}`,
	editionDate: DEMO_DATE,
	status: "success",
	startedAt: INGESTED_AT,
	finishedAt: isoAt("00:30:05"),
	sourceUrl: `https://huggingface.co/api/daily_papers?date=${DEMO_DATE}&limit=100&sort=publishedAt`,
	limitValue: 100,
	sortValue: "publishedAt",
	fetchedCount: dailyPaperEntries.rows.length,
	upsertedPaperCount: papers.rows.length,
	upsertedAuthorCount: authors.rows.length,
	upsertedOrganizationCount: organizations.rows.length,
	upsertedDailyEntryCount: dailyPaperEntries.rows.length,
	errorMessage: null,
	...ingestedTimestamps,
};

export const createFrom = (
	fields: Partial<IngestionRun> = {},
): IngestionRun => ({ ...demoRun, ...fields });

export const rows: IngestionRun[] = [demoRun];
