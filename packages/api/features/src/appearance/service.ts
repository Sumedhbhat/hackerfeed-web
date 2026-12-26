import {
	type Account,
	BUILT_IN_PALETTES,
	DEFAULT_PALETTE,
	MAX_PALETTES_PER_USER,
	type Palette,
	type PaletteInput,
	type PreferencesUpdateInput,
} from "@hackerfeed/entity-state/appearance";
import { DEFAULT_CHAT_PROVIDER } from "@hackerfeed/entity-state/chat-providers";
import {
	PaletteLimitReached,
	PaletteNotFound,
} from "@hackerfeed/entity-state/contract";
import { Context, Effect, Layer, Option } from "effect";
import { AppearanceRepository } from "./repository";

export class AppearanceService extends Context.Service<
	AppearanceService,
	{
		getAccount(appUserId: string): Effect.Effect<Account>;
		updatePreferences(
			appUserId: string,
			changes: PreferencesUpdateInput,
		): Effect.Effect<Account, PaletteNotFound>;
		listPalettes(appUserId: string): Effect.Effect<Palette[]>;
		createPalette(
			appUserId: string,
			input: PaletteInput,
		): Effect.Effect<Palette, PaletteLimitReached>;
		updatePalette(
			appUserId: string,
			id: string,
			input: PaletteInput,
		): Effect.Effect<Palette, PaletteNotFound>;
		deletePalette(appUserId: string, id: string): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/AppearanceService") {
	static readonly layer = Layer.effect(
		AppearanceService,
		Effect.gen(function* () {
			const appearance = yield* AppearanceRepository;

			const findPalette = (appUserId: string, id: string) => {
				const builtIn = BUILT_IN_PALETTES.find((palette) => palette.id === id);
				return builtIn
					? Effect.succeedSome(builtIn)
					: appearance.getPalette(appUserId, id);
			};

			const getAccount = Effect.fn("AppearanceService.getAccount")(function* (
				appUserId: string,
			) {
				const saved = Option.getOrUndefined(
					yield* appearance.getPreferences(appUserId),
				);
				const palette = saved?.paletteId
					? yield* findPalette(appUserId, saved.paletteId)
					: Option.none<Palette>();

				return {
					preferences: {
						mode: saved?.mode ?? "auto",
						palette: Option.getOrElse(palette, () => DEFAULT_PALETTE),
						chatProvider: saved?.chatProvider ?? DEFAULT_CHAT_PROVIDER,
						saved: saved !== undefined,
					},
				} satisfies Account;
			});

			return {
				getAccount,

				updatePreferences: Effect.fn("AppearanceService.updatePreferences")(
					function* (appUserId, changes) {
						const { paletteId } = changes;
						if (
							paletteId &&
							Option.isNone(yield* findPalette(appUserId, paletteId))
						)
							return yield* new PaletteNotFound({ paletteId });

						yield* appearance.savePreferences(appUserId, changes);
						return yield* getAccount(appUserId);
					},
				),

				listPalettes: (appUserId) =>
					Effect.map(appearance.listPalettes(appUserId), (own) => [
						...BUILT_IN_PALETTES,
						...own,
					]),

				createPalette: Effect.fn("AppearanceService.createPalette")(
					function* (appUserId, input) {
						const count = yield* appearance.countPalettes(appUserId);
						if (count >= MAX_PALETTES_PER_USER)
							return yield* new PaletteLimitReached({
								limit: MAX_PALETTES_PER_USER,
							});

						return yield* appearance.createPalette(appUserId, input);
					},
				),

				updatePalette: Effect.fn("AppearanceService.updatePalette")(
					function* (appUserId, id, input) {
						const updated = yield* appearance.updatePalette(
							appUserId,
							id,
							input,
						);
						if (Option.isNone(updated))
							return yield* new PaletteNotFound({ paletteId: id });

						return updated.value;
					},
				),

				deletePalette: appearance.deletePalette,
			};
		}),
	).pipe(Layer.provide(AppearanceRepository.layer));
}
