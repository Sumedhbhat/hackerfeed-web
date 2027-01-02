import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { runInterestAlerts } from "@hackerfeed/api-features/interest-alerts";
import { runNotificationDelivery } from "@hackerfeed/api-features/notifications";
import { hnStory } from "@hackerfeed/api-features/testing";
import type { ApiContract } from "@hackerfeed/entity-state/contract";
import type { ContractRouterClient } from "@orpc/contract";
import { describe, expect, vi } from "vitest";
import { INTEGRATION, test } from "./support/test";

const flag = vi.hoisted(() => ({ on: true }));
vi.mock("@hackerfeed/api-features/feature-flags", async (importOriginal) => ({
	...(await importOriginal<object>()),
	isFeatureEnabled: () => flag.on,
}));

const HOUR = 3_600_000;

type Reader = ContractRouterClient<ApiContract>;

function posted(hnStoryId: number, title: string, points = 250, hoursOld = 2) {
	return {
		hnStoryId,
		title,
		url: `https://example.com/${hnStoryId}`,
		points,
		commentCount: 20,
		postedAt: new Date(Date.now() - hoursOld * HOUR),
	};
}

async function followRust(reader: Reader) {
	const topic = await reader.interestAlerts.saveTopic({
		label: "Rust",
		status: "followed",
	});
	await reader.interestAlerts.updateSettings({
		enabled: true,
		sensitivity: "balanced",
	});
	return topic;
}

async function runCron(database: DatabaseContext) {
	await runInterestAlerts(database);
	await runNotificationDelivery(database);
}

async function storyAlerts(reader: Reader) {
	const { items, unreadCount } = await reader.notifications.list();
	return {
		unreadCount,
		stories: items.flatMap((item) =>
			item.kind === "story_alert" ? [item.story] : [],
		),
	};
}

describe("interest alerts", () => {
	test(
		"answer NOT_FOUND while the interestAlerts flag is off for the reader",
		INTEGRATION,
		async ({ api }) => {
			flag.on = false;
			try {
				await expect(
					api.as("user_alice").interestAlerts.overview(),
				).rejects.toMatchObject({ code: "NOT_FOUND" });
			} finally {
				flag.on = true;
			}
		},
	);

	test(
		"notify a reader who follows a topic, and only that reader",
		INTEGRATION,
		async ({ api, database, hackerNews }) => {
			hackerNews.post(posted(9001, "Rust in production"));
			const alice = api.as("user_alice");
			const bob = api.as("user_bob");
			await followRust(alice);
			await bob.interestAlerts.updateSettings({
				enabled: true,
				sensitivity: "balanced",
			});

			await runCron(database);
			await runCron(database);

			expect(await storyAlerts(alice)).toEqual({
				unreadCount: 1,
				stories: [
					expect.objectContaining({
						hnStoryId: 9001,
						topic: "Rust",
						openedAt: null,
						feedback: null,
					}),
				],
			});
			expect(await storyAlerts(bob)).toEqual({ unreadCount: 0, stories: [] });
			expect((await bob.interestAlerts.overview()).topics).toEqual([]);
		},
	);

	test(
		"don't let one reader change another's alerts or topics",
		INTEGRATION,
		async ({ api, database, hackerNews }) => {
			hackerNews.post(posted(9001, "Rust in production"));
			const alice = api.as("user_alice");
			const bob = api.as("user_bob");
			const topic = await followRust(alice);
			await runCron(database);
			const [story] = (await storyAlerts(alice)).stories;
			if (!story) throw new Error("expected a story alert");

			await expect(
				bob.interestAlerts.feedback({
					id: story.alertId,
					feedback: "not_interested",
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				bob.interestAlerts.removeTopic({ id: topic.id }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				bob.interestAlerts.opened({ id: story.alertId }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await bob.notifications.markRead({ through: new Date().toISOString() });

			expect(await storyAlerts(alice)).toEqual({
				unreadCount: 1,
				stories: [expect.objectContaining({ feedback: null, openedAt: null })],
			});
			expect((await alice.interestAlerts.overview()).topics).toHaveLength(1);
		},
	);

	test(
		"count an alert as opened only when the reader opens it from the notification",
		INTEGRATION,
		async ({ api, database, hackerNews }) => {
			hackerNews.post(posted(9001, "Rust in production"));
			const alice = api.as("user_alice");
			await followRust(alice);
			await runCron(database);

			await alice.views.story({
				action: "read",
				story: hnStory({ id: 9001, title: "Rust in production" }),
			});
			const [story] = (await storyAlerts(alice)).stories;
			expect(story?.openedAt).toBeNull();

			await alice.interestAlerts.opened({ id: story?.alertId ?? "" });
			await alice.interestAlerts.feedback({
				id: story?.alertId ?? "",
				feedback: "useful",
			});

			expect((await storyAlerts(alice)).stories).toEqual([
				expect.objectContaining({
					openedAt: expect.any(String),
					feedback: "useful",
				}),
			]);
			expect((await alice.interestAlerts.overview()).topics).toEqual([
				expect.objectContaining({
					label: "Rust",
					alertsSent: 1,
					alertsOpened: 1,
				}),
			]);
		},
	);

	test(
		"suggest topics the reader reads more than other stories, until followed or hidden",
		INTEGRATION,
		async ({ api, database, hackerNews }) => {
			hackerNews.post(
				...Array.from({ length: 12 }, (_, index) =>
					posted(100 + index, `Rust note ${index}`, 150, index + 1),
				),
				...Array.from({ length: 40 }, (_, index) =>
					posted(200 + index, `Python note ${index}`, 150, index * 0.5 + 1),
				),
			);
			await runInterestAlerts(database);
			const alice = api.as("user_alice");
			for (const id of [100, 101, 102, 103, 104, 200]) {
				await alice.views.story({
					action: "read",
					story: hnStory({ id, title: "Read" }),
				});
			}

			const labels = async () =>
				(await alice.interestAlerts.overview()).suggestions.map((s) => s.label);
			expect(await labels()).toContain("rust");
			expect(await labels()).not.toContain("python");

			await alice.interestAlerts.saveTopic({ label: "rust", status: "muted" });
			expect(await labels()).not.toContain("rust");
		},
	);

	test(
		"name a site topic by its site and keep a topic's first name",
		INTEGRATION,
		async ({ api }) => {
			const alice = api.as("user_alice");
			await alice.interestAlerts.saveTopic({
				label: "https://www.LWN.net",
				status: "followed",
			});
			await alice.interestAlerts.saveTopic({
				label: "site:lwn.net",
				status: "followed",
			});
			await alice.interestAlerts.saveTopic({
				label: "Rust",
				status: "followed",
			});
			await alice.interestAlerts.saveTopic({ label: "rust", status: "muted" });

			const { topics } = await alice.interestAlerts.overview();
			expect(topics).toHaveLength(2);
			expect(topics).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						label: "lwn.net",
						kind: "site",
						status: "followed",
					}),
					expect.objectContaining({
						label: "Rust",
						kind: "term",
						status: "muted",
					}),
				]),
			);
		},
	);

	test(
		"reject a topic with no words to follow",
		INTEGRATION,
		async ({ api }) => {
			await expect(
				api.as("user_alice").interestAlerts.saveTopic({
					label: "the of and",
					status: "followed",
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
		},
	);
});
