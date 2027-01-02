import { DEFAULT_PALETTE } from "@hackerfeed/entity-state/appearance";
import { DEFAULT_CHAT_PROVIDER } from "@hackerfeed/entity-state/chat-providers";
import {
	PaletteNotFound,
	TimeZoneRequired,
} from "@hackerfeed/entity-state/contract";
import { DEFAULT_DIGEST_TIME } from "@hackerfeed/entity-state/notifications";
import type {
	SettingChange,
	SettingName,
	Settings,
} from "@hackerfeed/entity-state/settings";
import { Context, Effect, Layer, Option } from "effect";
import { AppearanceService } from "../appearance/service";
import {
	type NotificationPreferences,
	NotificationService,
} from "../notifications/service";
import { SettingsRepository, type SettingsValues } from "./repository";

const SAVE_ATTEMPTS = 3;

const NOTIFICATION_SETTINGS: ReadonlySet<SettingName> = new Set([
	"paperNotifications",
	"digestTime",
	"timeZone",
]);

function toValues(changes: readonly SettingChange[]): SettingsValues {
	const values: SettingsValues = {};
	for (const change of changes) {
		switch (change.name) {
			case "theme":
				values.theme = change.value;
				break;
			case "palette":
				values.paletteId = change.value;
				break;
			case "chatProvider":
				values.chatProvider = change.value;
				break;
			case "paperNotifications":
				values.paperNotifications = change.value;
				break;
			case "digestTime":
				values.digestTime = change.value;
				break;
			case "timeZone":
				values.timeZone = change.value;
				break;
		}
	}
	return values;
}

const notificationPreferences = (
	values: SettingsValues | undefined,
): NotificationPreferences => ({
	mode: values?.paperNotifications ?? "off",
	digestTime: values?.digestTime ?? DEFAULT_DIGEST_TIME,
	timeZone: values?.timeZone ?? null,
});

export class SettingsService extends Context.Service<
	SettingsService,
	{
		get(appUserId: string): Effect.Effect<Settings>;
		update(
			appUserId: string,
			changes: readonly SettingChange[],
		): Effect.Effect<Settings, PaletteNotFound | TimeZoneRequired>;
	}
>()("@hackerfeed/api-features/SettingsService") {
	static readonly layer = Layer.effect(
		SettingsService,
		Effect.gen(function* () {
			const repository = yield* SettingsRepository;
			const appearance = yield* AppearanceService;
			const notifications = yield* NotificationService;

			const toSettings = Effect.fnUntraced(function* (
				appUserId: string,
				values: SettingsValues | undefined,
			) {
				const palette = values?.paletteId
					? Option.getOrUndefined(
							yield* appearance.findPalette(appUserId, values.paletteId),
						)
					: undefined;
				const { mode, digestTime, timeZone } = notificationPreferences(values);
				return {
					theme: values?.theme ?? "auto",
					palette: palette ?? DEFAULT_PALETTE,
					chatProvider: values?.chatProvider ?? DEFAULT_CHAT_PROVIDER,
					paperNotifications: mode,
					digestTime,
					timeZone,
					saved: values !== undefined,
				} satisfies Settings;
			});

			const saveWithSchedule = Effect.fnUntraced(function* (
				appUserId: string,
				before: SettingsValues | undefined,
				values: SettingsValues,
			) {
				const previous = notificationPreferences(before);
				const next = notificationPreferences({ ...before, ...values });
				if (next.mode === "digest" && !next.timeZone)
					return yield* new TimeZoneRequired();

				for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
					const schedule = yield* notifications.scheduleWrite(
						appUserId,
						previous,
						next,
					);
					if (yield* repository.saveWith(appUserId, values, schedule)) return;
				}
				return yield* Effect.die(
					new Error("Notification schedule kept changing while saving"),
				);
			});

			return {
				get: Effect.fn("SettingsService.get")(function* (appUserId) {
					const saved = yield* repository.get(appUserId);
					return yield* toSettings(appUserId, Option.getOrUndefined(saved));
				}),

				update: Effect.fn("SettingsService.update")(
					function* (appUserId, changes) {
						const values = toValues(changes);
						const { paletteId } = values;
						if (
							paletteId &&
							Option.isNone(yield* appearance.findPalette(appUserId, paletteId))
						)
							return yield* new PaletteNotFound({ paletteId });

						const before = Option.getOrUndefined(
							yield* repository.get(appUserId),
						);
						if (changes.some(({ name }) => NOTIFICATION_SETTINGS.has(name)))
							yield* saveWithSchedule(appUserId, before, values);
						else yield* repository.save(appUserId, values);
						return yield* toSettings(appUserId, { ...before, ...values });
					},
				),
			};
		}),
	).pipe(
		Layer.provide([
			SettingsRepository.layer,
			AppearanceService.layer,
			NotificationService.layer,
		]),
	);
}
