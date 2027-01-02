import type { CurrentReader } from "@hackerfeed/api-auth";
import type { Procedures } from "@hackerfeed/entity-state/contract";
import { type Effect, Layer } from "effect";
import { analyticsController } from "./analytics/controller";
import { ReadingActivityService } from "./analytics/service";
import { palettesController } from "./appearance/controller";
import { AppearanceService } from "./appearance/service";
import { favoritesController } from "./favorites/controller";
import { FavoriteRepository } from "./favorites/repository";
import { featureFlagsController } from "./feature-flags/controller";
import { notificationsController } from "./notifications/controller";
import { NotificationService } from "./notifications/service";
import { paperFavoritesController } from "./paper-favorites/controller";
import { PaperFavoriteService } from "./paper-favorites/service";
import { papersController } from "./papers/controller";
import { PaperRepository } from "./papers/repository";
import { PaperFeedService } from "./papers/service";
import { settingsController } from "./settings/controller";
import { SettingsService } from "./settings/service";
import { viewsController } from "./view-activity/controller";
import { ViewActivityRepository } from "./view-activity/repository";

/** What the controllers call. Needs only a database, so it can't hold a reader. */
export const services = Layer.mergeAll(
	AppearanceService.layer,
	FavoriteRepository.layer,
	NotificationService.layer,
	PaperFavoriteService.layer,
	PaperFeedService.layer,
	PaperRepository.layer,
	ReadingActivityService.layer,
	SettingsService.layer,
	ViewActivityRepository.layer,
);

type Domain = Procedures["_tag"] extends infer Tag
	? Tag extends `${infer Name}.${string}`
		? Name
		: never
	: never;

/** A domain's handlers, built for the request's reader. */
type Controller<Name extends Domain> = Effect.Effect<
	Record<
		Extract<Procedures["_tag"], `${Name}.${string}`>,
		(input: never) => Effect.Effect<unknown, unknown>
	>,
	never,
	CurrentReader | Layer.Success<typeof services>
>;

/** Every procedure's controller, by the domain its name starts with. */
export const router: { [Name in Domain]: Controller<Name> } = {
	analytics: analyticsController,
	favorites: favoritesController,
	featureFlags: featureFlagsController,
	notifications: notificationsController,
	palettes: palettesController,
	paperFavorites: paperFavoritesController,
	papers: papersController,
	settings: settingsController,
	views: viewsController,
};
