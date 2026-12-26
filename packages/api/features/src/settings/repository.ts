import type { Settings } from "@hackerfeed/entity-state/settings";
import { settingsSchema } from "@hackerfeed/entity-state/settings";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import type { Statement } from "effect/sql/Statement";

const { theme, chatProvider, paperNotifications, digestTime } =
	settingsSchema.fields;

const decodeRows = Schema.decodeUnknownEffect(
	Schema.Array(
		Schema.Struct({
			theme: Schema.NullOr(theme),
			paletteId: Schema.NullOr(Schema.String),
			chatProvider: Schema.NullOr(chatProvider),
			paperNotifications: Schema.NullOr(paperNotifications),
			digestTime: Schema.NullOr(digestTime),
			timeZone: Schema.NullOr(Schema.String),
		}),
	),
);

/** The settings a reader chose; a missing or null one means its default. */
export type SettingsValues = {
	theme?: Settings["theme"] | null;
	paletteId?: string | null;
	chatProvider?: Settings["chatProvider"] | null;
	paperNotifications?: Settings["paperNotifications"] | null;
	digestTime?: string | null;
	timeZone?: string | null;
};

export class SettingsRepository extends Context.Service<
	SettingsRepository,
	{
		get(appUserId: string): Effect.Effect<Option.Option<SettingsValues>>;
		save(appUserId: string, values: SettingsValues): Effect.Effect<void>;
		/** Saves with `derived` in one batch; true if `derived` returned a row. */
		saveWith(
			appUserId: string,
			values: SettingsValues,
			derived: Statement<unknown>,
		): Effect.Effect<boolean>;
	}
>()("@hackerfeed/api-features/SettingsRepository") {
	static readonly layer = Layer.effect(
		SettingsRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const upsert = (appUserId: string, values: SettingsValues) => {
				const updates = Object.entries(values).map(
					([column, value]) => sql`${sql(column)} = ${value}`,
				);
				return sql`
					INSERT INTO user_settings ${sql.insert({ appUserId, ...values })}
					ON CONFLICT (appUserId) DO UPDATE
					SET ${sql.csv([...updates, "updatedAt = CURRENT_TIMESTAMP"])}`;
			};

			return {
				get: Effect.fn("SettingsRepository.get")(function* (appUserId) {
					const [row] = yield* decodeRows(
						yield* sql`
							SELECT theme, paletteId, chatProvider, paperNotifications, digestTime, timeZone
							FROM user_settings WHERE appUserId = ${appUserId}`,
					);
					return Option.fromUndefinedOr(row);
				}, Effect.orDie),

				save: Effect.fn("SettingsRepository.save")(function* (
					appUserId,
					values,
				) {
					yield* upsert(appUserId, values);
				}, Effect.orDie),

				saveWith: Effect.fn("SettingsRepository.saveWith")(function* (
					appUserId,
					values,
					derived,
				) {
					const [, written] = yield* sql.batch([
						upsert(appUserId, values),
						derived,
					]);
					return written.length > 0;
				}, Effect.orDie),
			};
		}),
	);
}
