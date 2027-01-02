import { layerD1 } from "@hackerfeed/api-database/client";
import type { TestDatabase } from "@hackerfeed/api-database/testing";
import type { NotificationMode } from "@hackerfeed/entity-state/notifications";
import { notificationSchedules } from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { FetchHttpClient, type HttpClient } from "effect/http";
import type { SqlClient } from "effect/sql/SqlClient";
import { SettingsService } from "../settings/service";
import { createTestClock } from "../testing/clock";
import { NotificationDelivery } from "./delivery";
import { NotificationService } from "./service";
import { type VapidConfig, WebPush } from "./web-push";

export const EDITION = "2026-06-20";
export const NEXT_EDITION = "2026-06-21";

export type NotificationChoice = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string;
};

export const INDIA_DIGEST: NotificationChoice = {
	mode: "digest",
	digestTime: "08:00",
	timeZone: "Asia/Kolkata",
};

export const runAt = <A, E>(
	database: TestDatabase,
	iso: string,
	effect: Effect.Effect<A, E, SqlClient | HttpClient.HttpClient>,
) =>
	effect.pipe(
		Effect.provide([layerD1(database.$client), FetchHttpClient.layer]),
		createTestClock(new Date(iso)).use,
		Effect.runPromise,
	);

export function settingsAt(database: TestDatabase, iso: string) {
	return {
		subscribePush: (appUserId: string, endpoint: string) =>
			runAt(
				database,
				iso,
				NotificationService.use((notifications) =>
					notifications.subscribePush(appUserId, endpoint),
				).pipe(Effect.provide(NotificationService.layer)),
			),
		updateSettings: (
			appUserId: string,
			{ mode, digestTime, timeZone }: NotificationChoice,
		) =>
			runAt(
				database,
				iso,
				Effect.gen(function* () {
					const settings = yield* SettingsService;
					const notifications = yield* NotificationService;
					const saved = yield* settings.update(appUserId, [
						{ name: "paperNotifications", value: mode },
						{ name: "digestTime", value: digestTime },
						{ name: "timeZone", value: timeZone },
					]);
					return { ...saved, ...(yield* notifications.schedule(appUserId)) };
				}).pipe(
					Effect.provide([SettingsService.layer, NotificationService.layer]),
				),
			),
	};
}

export const deliverAt = (
	database: TestDatabase,
	iso: string,
	{
		digestsPerRun,
		vapid,
	}: { digestsPerRun?: number; vapid?: VapidConfig } = {},
) =>
	runAt(
		database,
		iso,
		NotificationDelivery.use((delivery) =>
			delivery.run({ digestsPerRun }),
		).pipe(
			Effect.provide(NotificationDelivery.layer),
			Effect.provide(vapid ? WebPush.layer(vapid) : WebPush.off),
		),
	);

export const inboxOf = async (database: TestDatabase, appUserId: string) =>
	(
		await runAt(
			database,
			"2026-06-20T00:00:00Z",
			NotificationService.use((notifications) =>
				notifications.list(appUserId),
			).pipe(Effect.provide(NotificationService.layer)),
		)
	).items;

export async function scheduleOf(database: TestDatabase, appUserId: string) {
	const [row] = await database
		.select()
		.from(notificationSchedules)
		.where(eq(notificationSchedules.appUserId, appUserId));
	return row;
}
