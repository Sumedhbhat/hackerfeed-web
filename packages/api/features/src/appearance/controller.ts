import { CurrentReader } from "@hackerfeed/api-auth";
import { appearanceRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { AppearanceService } from "./service";

export const appearanceController = appearanceRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const appearance = yield* AppearanceService;

			return appearanceRpcs.of({
				"account.me": () => appearance.getAccount(appUserId),
				"preferences.update": (changes) =>
					appearance.updatePreferences(appUserId, changes),
				"palettes.list": () => appearance.listPalettes(appUserId),
				"palettes.create": (palette) =>
					appearance.createPalette(appUserId, palette),
				"palettes.update": ({ id, ...palette }) =>
					appearance.updatePalette(appUserId, id, palette),
				"palettes.delete": ({ id }) => appearance.deletePalette(appUserId, id),
			});
		}),
	)
	.pipe(Layer.provide(AppearanceService.layer));
