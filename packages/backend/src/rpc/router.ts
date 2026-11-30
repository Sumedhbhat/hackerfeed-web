import { contract } from "@hackerfeed/entity-state/contract";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type {
	PaperFavoritesListInput,
	PaperFavoritesListOutput,
} from "@hackerfeed/entity-state/paper-favorites";
import type { PaperEdition } from "@hackerfeed/entity-state/papers";
import type {
	PaperViewAction,
	StoryLastViewed,
	StoryViewAction,
} from "@hackerfeed/entity-state/view-activity";
import type { CommonORPCErrorCode } from "@orpc/client";
import { implement, ORPCError } from "@orpc/server";
import * as Sentry from "@sentry/core";
import {
	type AppearanceService,
	createAppearanceServiceFromDatabase,
	PaletteLimitError,
	PaletteNotFoundError,
} from "../appearance/service";
import { createFavoriteServiceFromDatabase } from "../favorites/service";
import { createHuggingFacePaperFeedServiceFromDatabase } from "../huggingface-papers/feed";
import {
	createPaperFavoriteServiceFromDatabase,
	InvalidPaperFavoriteCursorError,
	PaperNotFoundError,
} from "../paper-favorites/service";
import {
	createReadingActivityServiceFromDatabase,
	type ReadingActivityService,
} from "../reading-activity/service";
import {
	createViewActivityServiceFromDatabase,
	ViewedPaperNotFoundError,
} from "../view-activity/service";
import type { RpcContext } from "./context";

type ListedFavorite = {
	story: {
		hnStoryId: number;
		title: string | null;
		url: string | null;
		text: string | null;
		score: number;
		hnPostedAt: Date | null;
		authorUsername: string | null;
		commentCount: number;
		commentIds: number[];
	};
	lastViewedAt: Date | null;
};

type FavoritesApiService = {
	listFavorites(user: RpcContext["user"]): Promise<ListedFavorite[]>;
	addFavorite(
		user: RpcContext["user"],
		story: HackerNewsStoryRecord,
	): Promise<unknown>;
	importLocalFavorites(
		user: RpcContext["user"],
		stories: HackerNewsStoryRecord[],
	): Promise<unknown>;
	removeFavorite(user: RpcContext["user"], hnStoryId: number): Promise<void>;
	clearFavorites(user: RpcContext["user"]): Promise<void>;
};

type PapersApiService = {
	getEdition(editionDate?: string): Promise<PaperEdition>;
};

type PaperFavoritesApiService = {
	listFavorites(
		user: RpcContext["user"],
		input: PaperFavoritesListInput,
	): Promise<PaperFavoritesListOutput>;
	addFavorite(user: RpcContext["user"], arxivId: string): Promise<void>;
	removeFavorite(user: RpcContext["user"], arxivId: string): Promise<void>;
	clearFavorites(user: RpcContext["user"]): Promise<void>;
};

type ViewActivityApiService = {
	recordStoryView(
		user: RpcContext["user"],
		story: HackerNewsStoryRecord,
		action: StoryViewAction,
	): Promise<void>;
	listStoriesLastViewed(
		user: RpcContext["user"],
		hnStoryIds: number[],
	): Promise<StoryLastViewed[]>;
	recordPaperView(
		user: RpcContext["user"],
		arxivId: string,
		action: PaperViewAction,
	): Promise<void>;
};

const base = implement(contract).$context<RpcContext>();

/** Each domain error and the API error it becomes; anything else is a 500. */
const DOMAIN_ERRORS: [new (...args: never[]) => Error, CommonORPCErrorCode][] =
	[
		[PaletteNotFoundError, "NOT_FOUND"],
		[PaletteLimitError, "BAD_REQUEST"],
		[PaperNotFoundError, "NOT_FOUND"],
		[InvalidPaperFavoriteCursorError, "BAD_REQUEST"],
		[ViewedPaperNotFoundError, "NOT_FOUND"],
	];

const traced = base.middleware(({ path, next }) =>
	Sentry.startSpan({ name: path.join("."), op: "rpc.server" }, async () => {
		try {
			return await next();
		} catch (error) {
			if (!(error instanceof ORPCError) || error.status >= 500)
				Sentry.captureException(error);
			throw error;
		}
	}),
);

const domainErrors = base.middleware(async ({ next }) => {
	try {
		return await next();
	} catch (error) {
		const mapped = DOMAIN_ERRORS.find(([type]) => error instanceof type);
		if (!mapped || !(error instanceof Error)) throw error;
		throw new ORPCError(mapped[1], { message: error.message, cause: error });
	}
});

const signedIn = base.middleware(({ context, next }) => {
	if (!context.user) {
		throw new ORPCError("UNAUTHORIZED", { message: "Authentication required" });
	}
	return next({ context: { user: context.user } });
});

const api = base.use(traced).use(domainErrors).use(signedIn);

function mapListedFavoriteToStory({
	story,
	lastViewedAt,
}: ListedFavorite): HackerNewsStoryRecord & { lastViewedAt: Date | null } {
	return {
		by: story.authorUsername,
		descendants: story.commentCount,
		id: story.hnStoryId,
		kids: story.commentIds,
		score: story.score,
		text: story.text,
		time: story.hnPostedAt
			? Math.floor(story.hnPostedAt.getTime() / 1_000)
			: null,
		title: story.title,
		type: "story",
		url: story.url,
		lastViewedAt,
	};
}

function getFavoritesApiService(
	database: RpcContext["database"],
	favorites?: FavoritesApiService,
) {
	if (favorites) return favorites;

	return createFavoriteServiceFromDatabase(database);
}

function getPapersApiService(
	database: RpcContext["database"],
	papers?: PapersApiService,
) {
	if (papers) return papers;

	return createHuggingFacePaperFeedServiceFromDatabase(database);
}

function getPaperFavoritesApiService(
	database: RpcContext["database"],
	paperFavorites?: PaperFavoritesApiService,
) {
	if (paperFavorites) return paperFavorites;

	return createPaperFavoriteServiceFromDatabase(database);
}

function getViewActivityApiService(
	database: RpcContext["database"],
	viewActivity?: ViewActivityApiService,
) {
	if (viewActivity) return viewActivity;

	return createViewActivityServiceFromDatabase(database);
}

function getAppearanceApiService(
	database: RpcContext["database"],
	appearance?: AppearanceService,
) {
	if (appearance) return appearance;

	return createAppearanceServiceFromDatabase(database);
}

function getReadingActivityApiService(
	database: RpcContext["database"],
	readingActivity?: ReadingActivityService,
) {
	if (readingActivity) return readingActivity;

	return createReadingActivityServiceFromDatabase(database);
}

export function createAppRouter(
	favorites?: FavoritesApiService,
	papers?: PapersApiService,
	paperFavorites?: PaperFavoritesApiService,
	viewActivity?: ViewActivityApiService,
	appearance?: AppearanceService,
	readingActivity?: ReadingActivityService,
) {
	return base.router({
		analytics: {
			readingDays: api.analytics.readingDays.handler(({ context, input }) =>
				getReadingActivityApiService(
					context.database,
					readingActivity,
				).listReadingDays(context.user, input.timeZone),
			),
		},
		account: {
			me: api.account.me.handler(({ context }) =>
				getAppearanceApiService(context.database, appearance).getAccount(
					context.user,
				),
			),
		},
		preferences: {
			update: api.preferences.update.handler(({ context, input }) =>
				getAppearanceApiService(context.database, appearance).updatePreferences(
					context.user,
					input,
				),
			),
		},
		palettes: {
			list: api.palettes.list.handler(({ context }) =>
				getAppearanceApiService(context.database, appearance).listPalettes(
					context.user,
				),
			),
			create: api.palettes.create.handler(({ context, input }) =>
				getAppearanceApiService(context.database, appearance).createPalette(
					context.user,
					input,
				),
			),
			update: api.palettes.update.handler(
				({ context, input: { id, ...palette } }) =>
					getAppearanceApiService(context.database, appearance).updatePalette(
						context.user,
						id,
						palette,
					),
			),
			delete: api.palettes.delete.handler(({ context, input }) =>
				getAppearanceApiService(context.database, appearance).deletePalette(
					context.user,
					input.id,
				),
			),
		},
		favorites: {
			list: api.favorites.list.handler(async ({ context }) => {
				const service = getFavoritesApiService(context.database, favorites);
				const favoritesList = await service.listFavorites(context.user);

				return favoritesList.map(mapListedFavoriteToStory);
			}),
			add: api.favorites.add.handler(async ({ context, input }) => {
				const service = getFavoritesApiService(context.database, favorites);
				await service.addFavorite(context.user, input);

				return input;
			}),
			remove: api.favorites.remove.handler(async ({ context, input }) => {
				const service = getFavoritesApiService(context.database, favorites);
				await service.removeFavorite(context.user, input.hnStoryId);
			}),
			clear: api.favorites.clear.handler(async ({ context }) => {
				const service = getFavoritesApiService(context.database, favorites);
				await service.clearFavorites(context.user);
			}),
			importLocal: api.favorites.importLocal.handler(
				async ({ context, input }) => {
					const service = getFavoritesApiService(context.database, favorites);
					await service.importLocalFavorites(context.user, input.stories);

					return input.stories;
				},
			),
		},
		papers: {
			edition: api.papers.edition.handler(({ context, input }) =>
				getPapersApiService(context.database, papers).getEdition(
					input.editionDate,
				),
			),
		},
		paperFavorites: {
			list: api.paperFavorites.list.handler(({ context, input }) =>
				getPaperFavoritesApiService(
					context.database,
					paperFavorites,
				).listFavorites(context.user, input),
			),
			add: api.paperFavorites.add.handler(async ({ context, input }) => {
				await getPaperFavoritesApiService(
					context.database,
					paperFavorites,
				).addFavorite(context.user, input.arxivId);
				return input;
			}),
			remove: api.paperFavorites.remove.handler(({ context, input }) =>
				getPaperFavoritesApiService(
					context.database,
					paperFavorites,
				).removeFavorite(context.user, input.arxivId),
			),
			clear: api.paperFavorites.clear.handler(({ context }) =>
				getPaperFavoritesApiService(
					context.database,
					paperFavorites,
				).clearFavorites(context.user),
			),
		},
		views: {
			story: api.views.story.handler(({ context, input }) =>
				getViewActivityApiService(
					context.database,
					viewActivity,
				).recordStoryView(context.user, input.story, input.action),
			),
			storiesLastViewed: api.views.storiesLastViewed.handler(
				({ context, input }) =>
					getViewActivityApiService(
						context.database,
						viewActivity,
					).listStoriesLastViewed(context.user, input.hnStoryIds),
			),
			paper: api.views.paper.handler(({ context, input }) =>
				getViewActivityApiService(
					context.database,
					viewActivity,
				).recordPaperView(context.user, input.arxivId, input.action),
			),
		},
	});
}

export type AppRouter = ReturnType<typeof createAppRouter>;
