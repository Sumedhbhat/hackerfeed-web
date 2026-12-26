import { CurrentReader } from "@hackerfeed/api-auth";
import { palettesRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { AppearanceService } from "./service";

export const palettesController = palettesRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const appearance = yield* AppearanceService;

			return palettesRpcs.of({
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
