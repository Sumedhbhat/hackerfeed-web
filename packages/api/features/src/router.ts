import { Layer } from "effect";
import { analyticsController } from "./analytics/controller";
import { palettesController } from "./appearance/controller";
import { favoritesController } from "./favorites/controller";
import { featureFlagsController } from "./feature-flags/controller";
import { notificationsController } from "./notifications/controller";
import { paperFavoritesController } from "./paper-favorites/controller";
import { papersController } from "./papers/controller";
import { settingsController } from "./settings/controller";
import { viewsController } from "./view-activity/controller";

/** Every procedure's handler. Needs the request's `CurrentReader` and a database. */
export const router = Layer.mergeAll(
	analyticsController,
	palettesController,
	favoritesController,
	featureFlagsController,
	notificationsController,
	paperFavoritesController,
	papersController,
	settingsController,
	viewsController,
);
