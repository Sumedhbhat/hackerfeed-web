import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import type { Fragment } from "effect/sql/Statement";
import { recordActivity } from "../activity/events";
import { PAPER_COLUMNS, paperRowFields } from "../papers/repository";
import { DateFromTimestamp, rowDecoder } from "../sql";

export type PaperFavoriteCursor = {
	createdAt: string;
	id: string;
};

const savedPaperFields = {
	...paperRowFields,
	favoriteId: Schema.String,
	savedAt: DateFromTimestamp,
};
const decodeSavedPapers = rowDecoder(savedPaperFields);
type SavedPaperRow = Schema.Struct.Type<typeof savedPaperFields>;

export class PaperFavoriteRepository extends Context.Service<
	PaperFavoriteRepository,
	{
		/** Newest first, starting after `cursor`. */
		list(
			appUserId: string,
			limit: number,
			cursor?: PaperFavoriteCursor,
		): Effect.Effect<readonly SavedPaperRow[]>;
		add(appUserId: string, paperId: string): Effect.Effect<void>;
		remove(appUserId: string, arxivId: string): Effect.Effect<void>;
		clear(appUserId: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/PaperFavoriteRepository") {
	static readonly layer = Layer.effect(
		PaperFavoriteRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const removeWhere = (appUserId: string, where: Fragment) =>
				sql.batch([
					recordActivity(
						sql,
						appUserId,
						"paper.unfavorited",
						sql`paperId FROM paper_favorites WHERE appUserId = ${appUserId} AND ${where}`,
					),
					sql`DELETE FROM paper_favorites WHERE appUserId = ${appUserId} AND ${where}`,
				]);

			return {
				list: Effect.fn("PaperFavoriteRepository.list")(function* (
					appUserId,
					limit,
					cursor,
				) {
					const afterCursor = cursor
						? sql`(paper_favorites.createdAt, paper_favorites.id) < (${cursor.createdAt}, ${cursor.id})`
						: sql`1 = 1`;
					return yield* decodeSavedPapers(
						yield* sql`
								SELECT
									paper_favorites.id AS favoriteId,
									paper_favorites.createdAt AS savedAt,
									${sql.literal(PAPER_COLUMNS)}
								FROM paper_favorites
								INNER JOIN hf_papers ON hf_papers.id = paper_favorites.paperId
								WHERE paper_favorites.appUserId = ${appUserId} AND ${afterCursor}
								ORDER BY paper_favorites.createdAt DESC, paper_favorites.id DESC
								LIMIT ${limit}`,
					);
				}, Effect.orDie),

				add: Effect.fn("PaperFavoriteRepository.add")(function* (
					appUserId,
					paperId,
				) {
					yield* sql.batch([
						recordActivity(
							sql,
							appUserId,
							"paper.favorited",
							sql`id FROM hf_papers
									WHERE id = ${paperId} AND NOT EXISTS (
										SELECT 1 FROM paper_favorites
										WHERE appUserId = ${appUserId} AND paperId = hf_papers.id
									)`,
						),
						sql`
								INSERT INTO paper_favorites ${sql.insert({ id: crypto.randomUUID(), appUserId, paperId })}
								ON CONFLICT (appUserId, paperId) DO NOTHING`,
					]);
				}, Effect.orDie),

				remove: Effect.fn("PaperFavoriteRepository.remove")(function* (
					appUserId,
					arxivId,
				) {
					yield* removeWhere(
						appUserId,
						sql`paperId IN (SELECT id FROM hf_papers WHERE arxivId = ${arxivId})`,
					);
				}, Effect.orDie),

				clear: Effect.fn("PaperFavoriteRepository.clear")(function* (
					appUserId,
				) {
					yield* removeWhere(appUserId, sql`1 = 1`);
				}, Effect.orDie),
			};
		}),
	);
}
