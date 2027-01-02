import { analyticsContract } from "./analytics/contract";
import { palettesContract } from "./appearance/contract";
import { favoritesContract } from "./favorites/contract";
import { featureFlagsContract } from "./feature-flags/contract";
import { interestAlertsContract } from "./interest-alerts/contract";
import { notificationsContract } from "./notifications/contract";
import { paperFavoritesContract } from "./paper-favorites/contract";
import { papersContract } from "./papers/contract";
import { rssFeedsContract } from "./rss-feeds/contract";
import { settingsContract } from "./settings/contract";
import { viewsContract } from "./view-activity/contract";

/** The API: every procedure the web app can call, with its input and output. */
export const contract = {
	analytics: analyticsContract,
	settings: settingsContract,
	palettes: palettesContract,
	favorites: favoritesContract,
	papers: papersContract,
	paperFavorites: paperFavoritesContract,
	rssFeeds: rssFeedsContract,
	views: viewsContract,
	featureFlags: featureFlagsContract,
	interestAlerts: interestAlertsContract,
	notifications: notificationsContract,
};

export type ApiContract = typeof contract;
