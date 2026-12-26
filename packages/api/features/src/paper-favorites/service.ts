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
import { PaperFavoriteRepository } from "./repository";

const D1_TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const toIsoDate = (timestamp: string) =>
	new Date(`${timestamp.replace(" ", "T")}Z`).toISOString();

const isTimestamp = Schema.makeFilter((value: string) => {
	const date = new Date(`${value.replace(" ", "T")}Z`);
	return (
		D1_TIMESTAMP.test(value) &&
		!Number.isNaN(date.getTime()) &&
		date.toISOString().slice(0, 19).replace("T", " ") === value
	);
});

/** Where a page ends, as URL-safe base64 of JSON, so the browser can hand it back. */
const Cursor = Schema.StringFromBase64Url.pipe(
	Schema.decodeTo(
		Schema.fromJsonString(
			Schema.Struct({
				v: Schema.Literal(1),
				createdAt: Schema.String.check(isTimestamp),
				id: Schema.String.check(Schema.isUUID(4)),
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
							savedAt: toIsoDate(paper.savedAt),
						})),
						nextCursor: last
							? yield* Effect.orDie(
									encodeCursor({
										v: 1,
										createdAt: last.savedAt,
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
