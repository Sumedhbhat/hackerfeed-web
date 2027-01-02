import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { DEFAULT_PALETTE } from "@hackerfeed/entity-state/appearance";
import { DEFAULT_CHAT_PROVIDER } from "@hackerfeed/entity-state/chat-providers";
import { DEFAULT_FEED_SETTINGS } from "@hackerfeed/entity-state/feed";
import { DEFAULT_DIGEST_TIME } from "@hackerfeed/entity-state/notifications";
import type {
	SettingChange,
	SettingName,
	Settings,
} from "@hackerfeed/entity-state/settings";
import {
	createAppearanceService,
	PaletteNotFoundError,
} from "../appearance/service";
import { InvalidInputError } from "../errors";
import {
	createNotificationService,
	type NotificationPreferences,
} from "../notifications/service";
import {
	createSettingsRepository,
	type SettingsRow,
	type SettingsValues,
} from "./repository";

const SAVE_ATTEMPTS = 3;

const NOTIFICATION_SETTINGS: ReadonlySet<SettingName> = new Set([
	"paperNotifications",
	"digestTime",
	"timeZone",
]);

export class TimeZoneRequiredError extends InvalidInputError {
	constructor() {
		super("Choose a time zone for the daily digest");
		this.name = "TimeZoneRequiredError";
	}
}

function toValues(changes: SettingChange[]): SettingsValues {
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
			case "feedWindow":
				values.feedWindow = change.value;
				break;
			case "feedSummaries":
				values.feedSummaries = change.value;
				break;
			case "hackerNews":
				values.hackerNews = change.value;
				break;
			case "hackerNewsView":
				values.hackerNewsView = change.value;
				break;
		}
	}
	return values;
}

const notificationPreferences = (
	values: SettingsValues | null,
): NotificationPreferences => ({
	mode: values?.paperNotifications ?? "off",
	digestTime: values?.digestTime ?? DEFAULT_DIGEST_TIME,
	timeZone: values?.timeZone ?? null,
});

export function createSettingsService(
	database: DatabaseContext,
	{ now = () => new Date() }: { now?: () => Date } = {},
) {
	const repository = createSettingsRepository(database);
	const appearance = createAppearanceService(database);
	const notifications = createNotificationService(database, { now });

	async function toSettings(
		appUserId: string,
		values: SettingsValues | null,
	): Promise<Settings> {
		const palette = values?.paletteId
			? await appearance.findPalette(appUserId, values.paletteId)
			: null;
		const { mode, digestTime, timeZone } = notificationPreferences(values);
		return {
			theme: values?.theme ?? "auto",
			palette: palette ?? DEFAULT_PALETTE,
			chatProvider: values?.chatProvider ?? DEFAULT_CHAT_PROVIDER,
			paperNotifications: mode,
			digestTime,
			timeZone,
			feedWindow: values?.feedWindow ?? DEFAULT_FEED_SETTINGS.feedWindow,
			feedSummaries:
				values?.feedSummaries ?? DEFAULT_FEED_SETTINGS.feedSummaries,
			hackerNews: values?.hackerNews ?? DEFAULT_FEED_SETTINGS.hackerNews,
			hackerNewsView:
				values?.hackerNewsView ?? DEFAULT_FEED_SETTINGS.hackerNewsView,
			saved: values !== null,
		};
	}

	async function saveWithSchedule(
		appUserId: string,
		before: SettingsRow | null,
		values: SettingsValues,
	) {
		const previous = notificationPreferences(before);
		const next = notificationPreferences({ ...before, ...values });
		if (next.mode === "digest" && !next.timeZone)
			throw new TimeZoneRequiredError();

		const save = repository.save(appUserId, values);
		for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
			const schedule = await notifications.scheduleWrite(
				appUserId,
				previous,
				next,
			);
			const [, written] = await database.batch([save, schedule.write]);
			if (written.length > 0) return;
		}
		throw new Error("Notification schedule kept changing while saving");
	}

	return {
		async get(appUserId: string) {
			return toSettings(appUserId, await repository.get(appUserId));
		},

		async update(appUserId: string, changes: SettingChange[]) {
			const values = toValues(changes);
			if (
				values.paletteId &&
				!(await appearance.findPalette(appUserId, values.paletteId))
			)
				throw new PaletteNotFoundError();

			const before = await repository.get(appUserId);
			if (changes.some((change) => NOTIFICATION_SETTINGS.has(change.name)))
				await saveWithSchedule(appUserId, before, values);
			else await repository.save(appUserId, values).run();
			return toSettings(appUserId, { ...before, ...values });
		},
	};
}
