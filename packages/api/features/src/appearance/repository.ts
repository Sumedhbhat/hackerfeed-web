import type {
	Palette,
	PaletteInput,
	PreferencesUpdateInput,
} from "@hackerfeed/entity-state/appearance";
import {
	paletteColorsSchema,
	preferencesUpdateInputSchema,
} from "@hackerfeed/entity-state/appearance/schemas";
import { DEFAULT_CHAT_PROVIDER } from "@hackerfeed/entity-state/chat-providers";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

const decodePalettes = Schema.decodeUnknownEffect(
	Schema.Array(
		Schema.Struct({
			...paletteColorsSchema.fields,
			id: Schema.String,
			name: Schema.String,
		}),
	),
);

const { mode, chatProvider } = preferencesUpdateInputSchema.fields;
const decodePreferences = Schema.decodeUnknownEffect(
	Schema.Array(
		Schema.Struct({
			mode,
			chatProvider,
			paletteId: Schema.NullOr(Schema.String),
		}),
	),
);
type PreferencesRow = Effect.Success<
	ReturnType<typeof decodePreferences>
>[number];

export class AppearanceRepository extends Context.Service<
	AppearanceRepository,
	{
		getPreferences(
			appUserId: string,
		): Effect.Effect<Option.Option<PreferencesRow>>;
		savePreferences(
			appUserId: string,
			changes: PreferencesUpdateInput,
		): Effect.Effect<void>;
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
				getPreferences: Effect.fn("AppearanceRepository.getPreferences")(
					function* (appUserId) {
						const [row] = yield* decodePreferences(
							yield* sql`SELECT mode, paletteId, chatProvider FROM user_preferences WHERE appUserId = ${appUserId}`,
						);
						return Option.fromUndefinedOr(row);
					},
					Effect.orDie,
				),

				savePreferences: Effect.fn("AppearanceRepository.savePreferences")(
					function* (appUserId, changes) {
						const { mode, paletteId, chatProvider } = changes;
						const updates = Object.entries({ mode, paletteId, chatProvider })
							.filter(([, value]) => value !== undefined)
							.map(([column, value]) => sql`${sql(column)} = ${value}`);
						yield* sql`
							INSERT INTO user_preferences ${sql.insert({
								appUserId,
								mode: mode ?? "auto",
								paletteId: paletteId ?? null,
								chatProvider: chatProvider ?? DEFAULT_CHAT_PROVIDER,
							})}
							ON CONFLICT (appUserId) DO UPDATE
							SET ${sql.csv([...updates, "updatedAt = CURRENT_TIMESTAMP"])}`;
					},
					Effect.orDie,
				),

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
						const [row] = yield* sql<{
							total: number;
						}>`SELECT count(*) AS total FROM palettes WHERE appUserId = ${appUserId}`;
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
						yield* sql.batch([
							sql`
								UPDATE user_preferences
								SET paletteId = NULL, updatedAt = CURRENT_TIMESTAMP
								WHERE appUserId = ${appUserId} AND paletteId = ${id}`,
							sql`DELETE FROM palettes WHERE appUserId = ${appUserId} AND id = ${id}`,
						]);
					},
					Effect.orDie,
				),
			};
		}),
	);
}
