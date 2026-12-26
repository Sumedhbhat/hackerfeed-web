import type { RpcGroup } from "effect/rpc";
import { analyticsRpcs } from "./analytics/contract";
import { appearanceRpcs } from "./appearance/contract";
import { InternalErrors } from "./errors";
import { favoritesRpcs } from "./favorites/contract";
import { featureFlagsRpcs } from "./feature-flags/contract";
import { paperFavoritesRpcs } from "./paper-favorites/contract";
import { papersRpcs } from "./papers/contract";
import { viewsRpcs } from "./view-activity/contract";

export {
	PaletteLimitReached,
	PaletteNotFound,
} from "./appearance/contract";
export { InternalError, InternalErrors } from "./errors";
export { InvalidPaperFavoritesCursor } from "./paper-favorites/contract";
export { PaperNotFound } from "./papers/contract";
export {
	analyticsRpcs,
	appearanceRpcs,
	favoritesRpcs,
	featureFlagsRpcs,
	paperFavoritesRpcs,
	papersRpcs,
	viewsRpcs,
};

/** The API: every procedure the web app can call, with its input, output and errors. */
export const contract = analyticsRpcs
	.merge(
		appearanceRpcs,
		favoritesRpcs,
		featureFlagsRpcs,
		paperFavoritesRpcs,
		papersRpcs,
		viewsRpcs,
	)
	.middleware(InternalErrors);

export type Procedures = RpcGroup.Rpcs<typeof contract>;
