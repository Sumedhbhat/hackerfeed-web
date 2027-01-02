import { authed } from "@hackerfeed/api-auth";
import { analyticsController } from "./analytics/controller";
import { palettesController } from "./appearance/controller";
import { favoritesController } from "./favorites/controller";
import { featureFlagsController } from "./feature-flags/controller";
import { interestAlertsController } from "./interest-alerts/controller";
import { notificationsController } from "./notifications/controller";
import { paperFavoritesController } from "./paper-favorites/controller";
import { papersController } from "./papers/controller";
import { rssFeedsController } from "./rss-feeds/controller";
import { settingsController } from "./settings/controller";
import { viewsController } from "./view-activity/controller";

export const router = authed.router({
	analytics: analyticsController,
	settings: settingsController,
	palettes: palettesController,
	favorites: favoritesController,
	papers: papersController,
	paperFavorites: paperFavoritesController,
	rssFeeds: rssFeedsController,
	views: viewsController,
	featureFlags: featureFlagsController,
	interestAlerts: interestAlertsController,
	notifications: notificationsController,
});

export type Router = typeof router;
