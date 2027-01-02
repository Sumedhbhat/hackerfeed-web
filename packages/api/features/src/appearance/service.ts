import {
	BUILT_IN_PALETTES,
	MAX_PALETTES_PER_USER,
	type Palette,
	type PaletteInput,
} from "@hackerfeed/entity-state/appearance";
import {
	PaletteLimitReached,
	PaletteNotFound,
} from "@hackerfeed/entity-state/contract";
import { Context, Effect, Layer, Option } from "effect";
import { AppearanceRepository } from "./repository";

export class AppearanceService extends Context.Service<
	AppearanceService,
	{
		/** A built-in palette or one of the reader's own. */
		findPalette(
			appUserId: string,
			id: string,
		): Effect.Effect<Option.Option<Palette>>;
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

			return {
				findPalette,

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
