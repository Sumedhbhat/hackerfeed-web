import type {
	Palette,
	PaletteInput,
} from "@hackerfeed/entity-state/appearance";
import { paletteColorsSchema } from "@hackerfeed/entity-state/appearance/schemas";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { rowDecoder } from "../sql";

const decodePalettes = rowDecoder({
	...paletteColorsSchema.fields,
	id: Schema.String,
	name: Schema.String,
});

const decodeTotals = rowDecoder({ total: Schema.Int });

export class AppearanceRepository extends Context.Service<
	AppearanceRepository,
	{
		listPalettes(appUserId: string): Effect.Effect<Palette[]>;
		getPalette(
			appUserId: string,
			id: string,
		): Effect.Effect<Option.Option<Palette>>;
		countPalettes(appUserId: string): Effect.Effect<number>;
		createPalette(
			appUserId: string,
			input: PaletteInput,
		): Effect.Effect<Palette>;
		updatePalette(
			appUserId: string,
			id: string,
			input: PaletteInput,
		): Effect.Effect<Option.Option<Palette>>;
		deletePalette(appUserId: string, id: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/AppearanceRepository") {
	static readonly layer = Layer.effect(
		AppearanceRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const paletteColumns = sql`id, name, baseRole, baseColor, accentColor`;
			const toPalettes = (rows: readonly unknown[]) =>
				Effect.map(decodePalettes(rows), (palettes) =>
					palettes.map((palette): Palette => ({ ...palette, builtIn: false })),
				);
			const toPalette = (rows: readonly unknown[]) =>
				Effect.map(toPalettes(rows), ([palette]) =>
					Option.fromUndefinedOr(palette),
				);

			return {
				listPalettes: Effect.fn("AppearanceRepository.listPalettes")(function* (
					appUserId,
				) {
					return yield* toPalettes(
						yield* sql`
								SELECT ${paletteColumns} FROM palettes
								WHERE appUserId = ${appUserId}
								ORDER BY createdAt, id`,
					);
				}, Effect.orDie),

				getPalette: Effect.fn("AppearanceRepository.getPalette")(function* (
					appUserId,
					id,
				) {
					return yield* toPalette(
						yield* sql`
								SELECT ${paletteColumns} FROM palettes
								WHERE appUserId = ${appUserId} AND id = ${id}`,
					);
				}, Effect.orDie),

				countPalettes: Effect.fn("AppearanceRepository.countPalettes")(
					function* (appUserId) {
						const [row] = yield* decodeTotals(
							yield* sql`SELECT count(*) AS total FROM palettes WHERE appUserId = ${appUserId}`,
						);
						return row?.total ?? 0;
					},
					Effect.orDie,
				),

				createPalette: Effect.fn("AppearanceRepository.createPalette")(
					function* (appUserId, input) {
						const id = crypto.randomUUID();
						yield* sql`INSERT INTO palettes ${sql.insert({ ...input, id, appUserId })}`;
						return { ...input, id, builtIn: false };
					},
					Effect.orDie,
				),

				updatePalette: Effect.fn("AppearanceRepository.updatePalette")(
					function* (appUserId, id, input) {
						return yield* toPalette(
							yield* sql`
								UPDATE palettes
								SET ${sql.update(input)}, updatedAt = CURRENT_TIMESTAMP
								WHERE appUserId = ${appUserId} AND id = ${id}
								RETURNING ${paletteColumns}`,
						);
					},
					Effect.orDie,
				),

				deletePalette: Effect.fn("AppearanceRepository.deletePalette")(
					function* (appUserId, id) {
						yield* sql`DELETE FROM palettes WHERE appUserId = ${appUserId} AND id = ${id}`;
					},
					Effect.orDie,
				),
			};
		}),
	);
}
