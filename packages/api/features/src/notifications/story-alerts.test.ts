import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { interestAlerts } from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { runInterestAlerts } from "../interest-alerts/run";
import { createInterestAlertService } from "../interest-alerts/service";
import { INTEGRATION, test } from "../test";
import { createVapidKeys, pushEndpoint } from "../testing/external-services";
import { appUserIdOf } from "../testing/seed";
import { createNotificationService } from "./service";
import { deliverAt, inboxOf } from "./testing";
import { createWebPushSender } from "./web-push";

const NOW = "2026-12-16T12:00:00.000Z";

async function followRust(database: DatabaseContext, workosUserId: string) {
	const appUserId = await appUserIdOf(database, workosUserId);
	const service = createInterestAlertService(database, () => new Date(NOW));
	await service.saveTopic(appUserId, "rust", "followed");
	await service.updateSettings(appUserId, {
		enabled: true,
		sensitivity: "balanced",
	});
	return appUserId;
}

const alertAt = (database: DatabaseContext, iso: string) =>
	runInterestAlerts(database, {
		now: () => new Date(iso),
		isEnabled: () => true,
	});

describe("story alert notifications", () => {
	test(
		"put each new alert in the reader's inbox once and nudge their browsers",
		INTEGRATION,
		async ({ database, hackerNews, pushService }) => {
			hackerNews.post({
				hnStoryId: 1,
				title: "Rust 2.0 is out",
				url: "https://example.com/rust",
				points: 420,
				commentCount: 80,
				postedAt: new Date("2026-12-16T09:00:00Z"),
			});
			const reader = await followRust(database, "user_reader");
			await createNotificationService(database).subscribePush(
				reader,
				pushEndpoint("laptop"),
			);
			const push = createWebPushSender({
				...(await createVapidKeys()),
				subject: "https://hackerfeed.test",
			});

			await alertAt(database, NOW);
			const first = await deliverAt(database, NOW, { push });
			await alertAt(database, "2026-12-16T12:30:00.000Z");
			const second = await deliverAt(database, "2026-12-16T12:30:00.000Z", {
				push,
			});

			expect(first).toMatchObject({ stories: 1, pushes: 1 });
			expect(second).toMatchObject({ stories: 0, pushes: 0 });
			expect(pushService.requests.map((request) => request.url)).toEqual([
				pushEndpoint("laptop"),
			]);
			const inbox = await inboxOf(database, reader);
			expect(inbox).toEqual([
				expect.objectContaining({
					kind: "story_alert",
					read: false,
					story: expect.objectContaining({
						hnStoryId: 1,
						title: "Rust 2.0 is out",
						topic: "rust",
						points: 420,
						postedAt: "2026-12-16T09:00:00.000Z",
					}),
				}),
			]);
		},
	);

	test(
		"don't deliver an alert to a reader who turned alerts off before delivery",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post({
				hnStoryId: 1,
				title: "Rust 2.0 is out",
				url: null,
				points: 420,
				commentCount: 80,
				postedAt: new Date("2026-12-16T09:00:00Z"),
			});
			const reader = await followRust(database, "user_reader");
			await alertAt(database, NOW);
			await createInterestAlertService(database).updateSettings(reader, {
				enabled: false,
			});

			expect(await deliverAt(database, NOW)).toMatchObject({ stories: 0 });
			expect(await inboxOf(database, reader)).toEqual([]);
		},
	);

	test(
		"drop the notification when its alert is deleted",
		INTEGRATION,
		async ({ database, hackerNews }) => {
			hackerNews.post({
				hnStoryId: 1,
				title: "Rust 2.0 is out",
				url: null,
				points: 420,
				commentCount: 80,
				postedAt: new Date("2026-12-16T09:00:00Z"),
			});
			const reader = await followRust(database, "user_reader");
			await alertAt(database, NOW);
			await deliverAt(database, NOW);
			expect(await inboxOf(database, reader)).toHaveLength(1);

			await database
				.delete(interestAlerts)
				.where(eq(interestAlerts.appUserId, reader))
				.run();

			expect(await inboxOf(database, reader)).toEqual([]);
		},
	);
});
