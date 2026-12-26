import { Layer } from "effect";
import { analyticsController } from "./analytics/controller";
import { appearanceController } from "./appearance/controller";
import { favoritesController } from "./favorites/controller";
import { featureFlagsController } from "./feature-flags/controller";
import { paperFavoritesController } from "./paper-favorites/controller";
import { papersController } from "./papers/controller";
import { viewsController } from "./view-activity/controller";

/** Every procedure's handler. Needs the request's `CurrentReader` and a database. */
export const router = Layer.mergeAll(
	analyticsController,
	appearanceController,
	favoritesController,
	featureFlagsController,
	paperFavoritesController,
	papersController,
	viewsController,
);
