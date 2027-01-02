import { CurrentReader } from "@hackerfeed/api-auth";
import { settingsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect } from "effect";
import { SettingsService } from "./service";

export const settingsController = Effect.gen(function* () {
	const { appUserId } = yield* CurrentReader;
	const settings = yield* SettingsService;

	return settingsRpcs.of({
		"settings.get": () => settings.get(appUserId),
		"settings.update": ({ changes }) => settings.update(appUserId, changes),
	});
});
