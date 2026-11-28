import * as schema from "@hackerfeed/entity-state/tables";
import { getTableName } from "drizzle-orm";
import { activityEventRows } from "./activity-events";
import { appUserRows } from "./app-users";
import { paletteRows, userPreferencesRows } from "./appearance";
import { authorRows } from "./authors";
import { dailyPaperEntryRows } from "./daily-paper-entries";
import { favoriteRows } from "./favorites";
import { ingestionRunRows } from "./ingestion-runs";
import { organizationRows } from "./organizations";
import { paperAuthorRows } from "./paper-authors";
import { paperFavoriteRows } from "./paper-favorites";
import { paperKeywordRows } from "./paper-keywords";
import { paperRows } from "./papers";
import { storyRows } from "./stories";

export type FixtureRow = Record<string, unknown>;

/** Every table with its demo rows, parents before the rows that reference them. */
export const fixtureTables = [
	[schema.appUsers, appUserRows],
	[schema.stories, storyRows],
	[schema.favorites, favoriteRows],
	[schema.hfOrganizations, organizationRows],
	[schema.hfPapers, paperRows],
	[schema.paperFavorites, paperFavoriteRows],
	[schema.palettes, paletteRows],
	[schema.userPreferences, userPreferencesRows],
	[schema.activityEvents, activityEventRows],
	[schema.hfAuthors, authorRows],
	[schema.hfPaperAuthors, paperAuthorRows],
	[schema.hfPaperKeywords, paperKeywordRows],
	[schema.hfDailyPaperEntries, dailyPaperEntryRows],
	[schema.hfIngestionRuns, ingestionRunRows],
] as const;

/** Every demo row, keyed by SQL table name. */
export const databaseFixtures = new Map<string, FixtureRow[]>(
	fixtureTables.map(([table, rows]) => [getTableName(table), rows]),
);
