import * as schema from "@hackerfeed/entity-state/tables";
import * as activityEvents from "./activity-events";
import * as appUsers from "./app-users";
import * as authors from "./authors";
import * as dailyPaperEntries from "./daily-paper-entries";
import * as favorites from "./favorites";
import * as ingestionRuns from "./ingestion-runs";
import * as interestAlerts from "./interest-alerts";
import * as notificationSchedules from "./notification-schedules";
import * as notifications from "./notifications";
import * as organizations from "./organizations";
import * as palettes from "./palettes";
import * as paperAuthors from "./paper-authors";
import * as paperFavorites from "./paper-favorites";
import * as paperKeywords from "./paper-keywords";
import * as papers from "./papers";
import * as pushSubscriptions from "./push-subscriptions";
import * as rssFeeds from "./rss-feeds";
import * as rssItems from "./rss-items";
import * as stories from "./stories";
import * as userPreferences from "./user-preferences";
import * as userSettings from "./user-settings";

export type FixtureRow = Record<string, unknown>;

/** Every table with its demo rows, parents before the rows that reference them. */
export const fixtureTables = [
	[schema.appUsers, appUsers.rows],
	[schema.stories, stories.rows],
	[schema.favorites, favorites.rows],
	[schema.hfOrganizations, organizations.rows],
	[schema.hfPapers, papers.rows],
	[schema.paperFavorites, paperFavorites.rows],
	[schema.palettes, palettes.rows],
	[schema.userPreferences, userPreferences.rows],
	[schema.userSettings, userSettings.rows],
	[schema.activityEvents, activityEvents.rows],
	[schema.hfAuthors, authors.rows],
	[schema.hfPaperAuthors, paperAuthors.rows],
	[schema.hfPaperKeywords, paperKeywords.rows],
	[schema.hfDailyPaperEntries, dailyPaperEntries.rows],
	[schema.hfIngestionRuns, ingestionRuns.rows],
	[schema.rssFeeds, rssFeeds.rows],
	[schema.rssItems, rssItems.rows],
	[schema.interestCandidateStories, interestAlerts.candidateRows],
	[schema.interestAlertSettings, interestAlerts.settingsRows],
	[schema.interestTopics, interestAlerts.topicRows],
	[schema.interestAlerts, interestAlerts.rows],
	[schema.notificationSchedules, notificationSchedules.rows],
	[schema.notifications, notifications.rows],
	[schema.pushSubscriptions, pushSubscriptions.rows],
] as const;
