import { authed } from "@hackerfeed/api-auth";
import { analyticsController } from "./analytics/controller";
import {
	accountController,
	palettesController,
	preferencesController,
} from "./appearance/controller";
import { favoritesController } from "./favorites/controller";
import { featureFlagsController } from "./feature-flags/controller";
import { paperFavoritesController } from "./paper-favorites/controller";
import { papersController } from "./papers/controller";
import { rssFeedsController } from "./rss-feeds/controller";
import { viewsController } from "./view-activity/controller";

export const router = authed.router({
	analytics: analyticsController,
	account: accountController,
	preferences: preferencesController,
	palettes: palettesController,
	favorites: favoritesController,
	papers: papersController,
	paperFavorites: paperFavoritesController,
	rssFeeds: rssFeedsController,
	views: viewsController,
	featureFlags: featureFlagsController,
});

export type Router = typeof router;
