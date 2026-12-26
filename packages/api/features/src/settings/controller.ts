import { CurrentReader } from "@hackerfeed/api-auth";
import { settingsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { SettingsService } from "./service";

export const settingsController = settingsRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const settings = yield* SettingsService;

			return settingsRpcs.of({
				"settings.get": () => settings.get(appUserId),
				"settings.update": ({ changes }) => settings.update(appUserId, changes),
			});
		}),
	)
	.pipe(Layer.provide(SettingsService.layer));
