import {
	readingDaysInputSchema,
	readingDaysOutputSchema,
} from "@hackerfeed/entity-state/analytics";
import {
	accountOutputSchema,
	paletteIdInputSchema,
	paletteInputSchema,
	paletteListOutputSchema,
	paletteSchema,
	paletteUpdateInputSchema,
	preferencesUpdateInputSchema,
} from "@hackerfeed/entity-state/appearance";
import {
	favoriteStoriesOutputSchema,
	favoriteStoryIdInputSchema,
	hackerNewsStorySchema,
	importedFavoritesOutputSchema,
	importLocalFavoritesInputSchema,
} from "@hackerfeed/entity-state/favorites";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import {
	type PaperFavoritesListInput,
	type PaperFavoritesListOutput,
	paperFavoriteInputSchema,
	paperFavoritesListInputSchema,
	paperFavoritesListOutputSchema,
} from "@hackerfeed/entity-state/paper-favorites";
import {
	type PaperEdition,
	paperEditionInputSchema,
	paperEditionOutputSchema,
} from "@hackerfeed/entity-state/papers";
import {
	type PaperViewAction,
	paperViewInputSchema,
	type StoryLastViewed,
	type StoryViewAction,
	storiesLastViewedInputSchema,
	storiesLastViewedOutputSchema,
	storyViewInputSchema,
} from "@hackerfeed/entity-state/view-activity";
import * as Sentry from "@sentry/core/server";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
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
import type { TrpcContext } from "./context";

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
	listFavorites(user: TrpcContext["user"]): Promise<ListedFavorite[]>;
	addFavorite(
		user: TrpcContext["user"],
		story: HackerNewsStoryRecord,
	): Promise<unknown>;
	importLocalFavorites(
		user: TrpcContext["user"],
		stories: HackerNewsStoryRecord[],
	): Promise<unknown>;
	removeFavorite(user: TrpcContext["user"], hnStoryId: number): Promise<void>;
	clearFavorites(user: TrpcContext["user"]): Promise<void>;
};

type PapersApiService = {
	getEdition(editionDate?: string): Promise<PaperEdition>;
};

type PaperFavoritesApiService = {
	listFavorites(
		user: TrpcContext["user"],
		input: PaperFavoritesListInput,
	): Promise<PaperFavoritesListOutput>;
	addFavorite(user: TrpcContext["user"], arxivId: string): Promise<void>;
	removeFavorite(user: TrpcContext["user"], arxivId: string): Promise<void>;
	clearFavorites(user: TrpcContext["user"]): Promise<void>;
};

type ViewActivityApiService = {
	recordStoryView(
		user: TrpcContext["user"],
		story: HackerNewsStoryRecord,
		action: StoryViewAction,
	): Promise<void>;
	listStoriesLastViewed(
		user: TrpcContext["user"],
		hnStoryIds: number[],
	): Promise<StoryLastViewed[]>;
	recordPaperView(
		user: TrpcContext["user"],
		arxivId: string,
		action: PaperViewAction,
	): Promise<void>;
};

const t = initTRPC.context<TrpcContext>().create({
	transformer: superjson,
	// The demo build runs this router in the browser.
	allowOutsideOfServer: true,
});

const tracedProcedure = t.procedure.use(Sentry.trpcMiddleware());

const protectedProcedure = tracedProcedure.use(({ ctx, next }) => {
	if (!ctx.user) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Authentication required",
		});
	}

	return next({ ctx: { database: ctx.database, user: ctx.user } });
});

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
	database: TrpcContext["database"],
	favorites?: FavoritesApiService,
) {
	if (favorites) return favorites;

	return createFavoriteServiceFromDatabase(database);
}

function getPapersApiService(
	database: TrpcContext["database"],
	papers?: PapersApiService,
) {
	if (papers) return papers;

	return createHuggingFacePaperFeedServiceFromDatabase(database);
}

function getPaperFavoritesApiService(
	database: TrpcContext["database"],
	paperFavorites?: PaperFavoritesApiService,
) {
	if (paperFavorites) return paperFavorites;

	return createPaperFavoriteServiceFromDatabase(database);
}

function getViewActivityApiService(
	database: TrpcContext["database"],
	viewActivity?: ViewActivityApiService,
) {
	if (viewActivity) return viewActivity;

	return createViewActivityServiceFromDatabase(database);
}

function getAppearanceApiService(
	database: TrpcContext["database"],
	appearance?: AppearanceService,
) {
	if (appearance) return appearance;

	return createAppearanceServiceFromDatabase(database);
}

function getReadingActivityApiService(
	database: TrpcContext["database"],
	readingActivity?: ReadingActivityService,
) {
	if (readingActivity) return readingActivity;

	return createReadingActivityServiceFromDatabase(database);
}

function mapAppearanceError(error: unknown): never {
	if (error instanceof PaletteNotFoundError) {
		throw new TRPCError({ code: "NOT_FOUND", message: error.message });
	}

	if (error instanceof PaletteLimitError) {
		throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
	}

	throw error;
}

function mapPaperFavoriteError(error: unknown): never {
	if (error instanceof PaperNotFoundError) {
		throw new TRPCError({ code: "NOT_FOUND", message: error.message });
	}

	if (error instanceof InvalidPaperFavoriteCursorError) {
		throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
	}

	throw error;
}

function mapViewActivityError(error: unknown): never {
	if (error instanceof ViewedPaperNotFoundError) {
		throw new TRPCError({ code: "NOT_FOUND", message: error.message });
	}

	throw error;
}

export function createAppRouter(
	favorites?: FavoritesApiService,
	papers?: PapersApiService,
	paperFavorites?: PaperFavoritesApiService,
	viewActivity?: ViewActivityApiService,
	appearance?: AppearanceService,
	readingActivity?: ReadingActivityService,
) {
	return t.router({
		analytics: t.router({
			readingDays: protectedProcedure
				.input(readingDaysInputSchema)
				.output(readingDaysOutputSchema)
				.query(({ ctx, input }) =>
					getReadingActivityApiService(
						ctx.database,
						readingActivity,
					).listReadingDays(ctx.user, input.timeZone),
				),
		}),
		account: t.router({
			me: protectedProcedure
				.output(accountOutputSchema)
				.query(({ ctx }) =>
					getAppearanceApiService(ctx.database, appearance).getAccount(
						ctx.user,
					),
				),
		}),
		preferences: t.router({
			update: protectedProcedure
				.input(preferencesUpdateInputSchema)
				.output(accountOutputSchema)
				.mutation(({ ctx, input }) =>
					getAppearanceApiService(ctx.database, appearance)
						.updatePreferences(ctx.user, input)
						.catch(mapAppearanceError),
				),
		}),
		palettes: t.router({
			list: protectedProcedure
				.output(paletteListOutputSchema)
				.query(({ ctx }) =>
					getAppearanceApiService(ctx.database, appearance).listPalettes(
						ctx.user,
					),
				),

			create: protectedProcedure
				.input(paletteInputSchema)
				.output(paletteSchema)
				.mutation(({ ctx, input }) =>
					getAppearanceApiService(ctx.database, appearance)
						.createPalette(ctx.user, input)
						.catch(mapAppearanceError),
				),

			update: protectedProcedure
				.input(paletteUpdateInputSchema)
				.output(paletteSchema)
				.mutation(({ ctx, input: { id, ...palette } }) =>
					getAppearanceApiService(ctx.database, appearance)
						.updatePalette(ctx.user, id, palette)
						.catch(mapAppearanceError),
				),

			delete: protectedProcedure
				.input(paletteIdInputSchema)
				.mutation(({ ctx, input }) =>
					getAppearanceApiService(ctx.database, appearance).deletePalette(
						ctx.user,
						input.id,
					),
				),
		}),
		favorites: t.router({
			list: protectedProcedure
				.output(favoriteStoriesOutputSchema)
				.query(async ({ ctx }) => {
					const service = getFavoritesApiService(ctx.database, favorites);
					const favoritesList = await service.listFavorites(ctx.user);

					return favoritesList.map(mapListedFavoriteToStory);
				}),

			add: protectedProcedure
				.input(hackerNewsStorySchema)
				.output(hackerNewsStorySchema)
				.mutation(async ({ ctx, input }) => {
					const service = getFavoritesApiService(ctx.database, favorites);
					await service.addFavorite(ctx.user, input);

					return input;
				}),

			remove: protectedProcedure
				.input(favoriteStoryIdInputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getFavoritesApiService(ctx.database, favorites);
					await service.removeFavorite(ctx.user, input.hnStoryId);
				}),

			clear: protectedProcedure.mutation(async ({ ctx }) => {
				const service = getFavoritesApiService(ctx.database, favorites);
				await service.clearFavorites(ctx.user);
			}),

			importLocal: protectedProcedure
				.input(importLocalFavoritesInputSchema)
				.output(importedFavoritesOutputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getFavoritesApiService(ctx.database, favorites);
					await service.importLocalFavorites(ctx.user, input.stories);

					return input.stories;
				}),
		}),
		papers: t.router({
			edition: protectedProcedure
				.input(paperEditionInputSchema)
				.output(paperEditionOutputSchema)
				.query(async ({ ctx, input }) => {
					const service = getPapersApiService(ctx.database, papers);
					return service.getEdition(input.editionDate);
				}),
		}),
		paperFavorites: t.router({
			list: protectedProcedure
				.input(paperFavoritesListInputSchema)
				.output(paperFavoritesListOutputSchema)
				.query(async ({ ctx, input }) => {
					const service = getPaperFavoritesApiService(
						ctx.database,
						paperFavorites,
					);

					try {
						return await service.listFavorites(ctx.user, input);
					} catch (error) {
						return mapPaperFavoriteError(error);
					}
				}),

			add: protectedProcedure
				.input(paperFavoriteInputSchema)
				.output(paperFavoriteInputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getPaperFavoritesApiService(
						ctx.database,
						paperFavorites,
					);

					try {
						await service.addFavorite(ctx.user, input.arxivId);
						return input;
					} catch (error) {
						return mapPaperFavoriteError(error);
					}
				}),

			remove: protectedProcedure
				.input(paperFavoriteInputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getPaperFavoritesApiService(
						ctx.database,
						paperFavorites,
					);
					await service.removeFavorite(ctx.user, input.arxivId);
				}),

			clear: protectedProcedure.mutation(async ({ ctx }) => {
				const service = getPaperFavoritesApiService(
					ctx.database,
					paperFavorites,
				);
				await service.clearFavorites(ctx.user);
			}),
		}),
		views: t.router({
			story: protectedProcedure
				.input(storyViewInputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getViewActivityApiService(ctx.database, viewActivity);
					await service.recordStoryView(ctx.user, input.story, input.action);
				}),

			storiesLastViewed: protectedProcedure
				.input(storiesLastViewedInputSchema)
				.output(storiesLastViewedOutputSchema)
				.query(({ ctx, input }) =>
					getViewActivityApiService(
						ctx.database,
						viewActivity,
					).listStoriesLastViewed(ctx.user, input.hnStoryIds),
				),

			paper: protectedProcedure
				.input(paperViewInputSchema)
				.mutation(async ({ ctx, input }) => {
					const service = getViewActivityApiService(ctx.database, viewActivity);

					try {
						await service.recordPaperView(
							ctx.user,
							input.arxivId,
							input.action,
						);
					} catch (error) {
						return mapViewActivityError(error);
					}
				}),
		}),
	});
}

export type AppRouter = ReturnType<typeof createAppRouter>;
