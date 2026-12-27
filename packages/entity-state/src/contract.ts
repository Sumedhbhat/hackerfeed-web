import type { RpcGroup } from "effect/rpc";
import { analyticsRpcs } from "./analytics/contract";
import { palettesRpcs } from "./appearance/contract";
import { favoritesRpcs } from "./favorites/contract";
import { featureFlagsRpcs } from "./feature-flags/contract";
import { notificationsRpcs } from "./notifications/contract";
import { paperFavoritesRpcs } from "./paper-favorites/contract";
import { papersRpcs } from "./papers/contract";
import { settingsRpcs } from "./settings/contract";
import { viewsRpcs } from "./view-activity/contract";

export {
	PaletteLimitReached,
	PaletteNotFound,
} from "./appearance/contract";
export { CurrentTraceId, HiddenDefect, InternalError } from "./errors";
export { InvalidPaperFavoritesCursor } from "./paper-favorites/contract";
export { PaperNotFound } from "./papers/contract";
export { TimeZoneRequired } from "./settings/contract";
export {
	analyticsRpcs,
	favoritesRpcs,
	featureFlagsRpcs,
	notificationsRpcs,
	palettesRpcs,
	paperFavoritesRpcs,
	papersRpcs,
	settingsRpcs,
	viewsRpcs,
};

/** The API: every procedure the web app can call, with its input, output and errors. */
export const contract = analyticsRpcs.merge(
	palettesRpcs,
	favoritesRpcs,
	featureFlagsRpcs,
	notificationsRpcs,
	paperFavoritesRpcs,
	papersRpcs,
	settingsRpcs,
	viewsRpcs,
);

export type Procedures = RpcGroup.Rpcs<typeof contract>;

/** Calls one request may carry; the client splits more, and the API refuses them. */
export const MAX_CALLS_PER_REQUEST = 10;
