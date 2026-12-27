import {
	InvalidPaperFavoritesCursor,
	type PaperNotFound,
} from "@hackerfeed/entity-state/contract";
import {
	DEFAULT_PAPER_FAVORITES_LIMIT,
	type PaperFavoritesListInput,
	type PaperFavoritesListOutput,
} from "@hackerfeed/entity-state/paper-favorites";
import { Context, Effect, Layer, Schema } from "effect";
import { projectPaperPresentation } from "../papers/paper-presentation";
import { PaperRepository } from "../papers/repository";
import { isTimestamp, timestampFromDate } from "../sql";
import { PaperFavoriteRepository } from "./repository";

/** Where a page ends, as URL-safe base64 of JSON, so the browser can hand it back. */
const Cursor = Schema.String.check(Schema.isPattern(/^[\w-]+$/)).pipe(
	Schema.decodeTo(Schema.StringFromBase64Url),
	Schema.decodeTo(
		Schema.fromJsonString(
			Schema.Struct({
				v: Schema.Literal(1),
				createdAt: Schema.String.check(isTimestamp),
				id: Schema.String.check(Schema.isUUID(4), Schema.isLowercased()),
			}),
		),
	),
);
const encodeCursor = Schema.encodeEffect(Cursor);
const decodeCursor = Schema.decodeUnknownEffect(Cursor, {
	onExcessProperty: "error",
});

export class PaperFavoriteService extends Context.Service<
	PaperFavoriteService,
	{
		list(
			appUserId: string,
			input: PaperFavoritesListInput,
		): Effect.Effect<PaperFavoritesListOutput, InvalidPaperFavoritesCursor>;
		add(appUserId: string, arxivId: string): Effect.Effect<void, PaperNotFound>;
		remove(appUserId: string, arxivId: string): Effect.Effect<void>;
		clear(appUserId: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/PaperFavoriteService") {
	static readonly layer = Layer.effect(
		PaperFavoriteService,
		Effect.gen(function* () {
			const favorites = yield* PaperFavoriteRepository;
			const papers = yield* PaperRepository;

			return {
				list: Effect.fn("PaperFavoriteService.list")(function* (
					appUserId,
					{ cursor, limit = DEFAULT_PAPER_FAVORITES_LIMIT },
				) {
					const after =
						cursor === undefined
							? undefined
							: yield* decodeCursor(cursor).pipe(
									Effect.mapError(() => new InvalidPaperFavoritesCursor()),
								);
					const rows = yield* favorites.list(appUserId, limit + 1, after);
					const page = yield* papers.withMetadata(rows.slice(0, limit));
					const last = rows.length > limit ? page.at(-1) : undefined;

					return {
						items: page.map((paper) => ({
							...projectPaperPresentation(paper),
							savedAt: paper.savedAt.toISOString(),
						})),
						nextCursor: last
							? yield* Effect.orDie(
									encodeCursor({
										v: 1,
										createdAt: timestampFromDate(last.savedAt),
										id: last.favoriteId,
									}),
								)
							: null,
					};
				}),

				add: Effect.fn("PaperFavoriteService.add")(
					function* (appUserId, arxivId) {
						yield* favorites.add(appUserId, yield* papers.getId(arxivId));
					},
				),

				remove: favorites.remove,
				clear: favorites.clear,
			};
		}),
	).pipe(Layer.provide([PaperFavoriteRepository.layer, PaperRepository.layer]));
}
