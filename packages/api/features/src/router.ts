import { authed } from "@hackerfeed/api-auth";
import { analyticsController } from "./analytics/controller";
import {
	accountController,
	palettesController,
	preferencesController,
} from "./appearance/controller";
import { favoritesController } from "./favorites/controller";
import { featureFlagsController } from "./feature-flags/controller";
import { notificationsController } from "./notifications/controller";
import { paperFavoritesController } from "./paper-favorites/controller";
import { papersController } from "./papers/controller";
import { viewsController } from "./view-activity/controller";

export const router = authed.router({
	analytics: analyticsController,
	account: accountController,
	preferences: preferencesController,
	palettes: palettesController,
	favorites: favoritesController,
	papers: papersController,
	paperFavorites: paperFavoritesController,
	views: viewsController,
	featureFlags: featureFlagsController,
	notifications: notificationsController,
});

export type Router = typeof router;
