import { analyticsContract } from "./analytics/contract";
import {
	accountContract,
	palettesContract,
	preferencesContract,
} from "./appearance/contract";
import { favoritesContract } from "./favorites/contract";
import { featureFlagsContract } from "./feature-flags/contract";
import { paperFavoritesContract } from "./paper-favorites/contract";
import { papersContract } from "./papers/contract";
import { rssFeedsContract } from "./rss-feeds/contract";
import { viewsContract } from "./view-activity/contract";

/** The API: every procedure the web app can call, with its input and output. */
export const contract = {
	analytics: analyticsContract,
	account: accountContract,
	preferences: preferencesContract,
	palettes: palettesContract,
	favorites: favoritesContract,
	papers: papersContract,
	paperFavorites: paperFavoritesContract,
	rssFeeds: rssFeedsContract,
	views: viewsContract,
	featureFlags: featureFlagsContract,
};

export type ApiContract = typeof contract;
