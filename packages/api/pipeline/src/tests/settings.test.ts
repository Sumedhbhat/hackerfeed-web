import { DEFAULT_PALETTE } from "@hackerfeed/entity-state/appearance";
import type { SettingChange } from "@hackerfeed/entity-state/settings";
import { userSettings } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "./support/test";

const unknownPaletteId = "3f0e7c0a-5b0e-4f43-9d0b-1c2d3e4f5a6b";

const INDIA_DIGEST: SettingChange[] = [
	{ name: "paperNotifications", value: "digest" },
	{ name: "digestTime", value: "08:00" },
	{ name: "timeZone", value: "Asia/Kolkata" },
];

describe("settings access", () => {
	test(
		"needs a signed-in reader for every procedure",
		INTEGRATION,
		async ({ api }) => {
			for (const [path, method] of [
				["get", "GET"],
				["update", "POST"],
			]) {
				const response = await api.request(`/api/rpc/settings/${path}`, {
					method,
				});
				expect(response.status).toBe(401);
			}
		},
	);
});

describe("settings", () => {
	test(
		"answer with the defaults, unsaved, for a reader who never chose",
		INTEGRATION,
		async ({ api, database }) => {
			expect(await api.as("user_reader").settings.get()).toEqual({
				theme: "auto",
				palette: DEFAULT_PALETTE,
				chatProvider: "chatgpt",
				paperNotifications: "off",
				digestTime: "08:00",
				timeZone: null,
				feedWindow: "month",
				feedSummaries: true,
				hackerNews: true,
				hackerNewsView: "top",
				saved: false,
			});
			expect(await database.select().from(userSettings).all()).toEqual([]);
		},
	);

	test(
		"save one setting without touching the others",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");

			await reader.settings.update({
				changes: [{ name: "palette", value: "ember" }],
			});
			const settings = await reader.settings.update({
				changes: [{ name: "theme", value: "dark" }],
			});

			expect(settings).toMatchObject({
				theme: "dark",
				palette: { id: "ember", builtIn: true },
				chatProvider: "chatgpt",
				paperNotifications: "off",
				saved: true,
			});
			expect(await reader.settings.get()).toEqual(settings);
		},
	);

	test("save several settings in one change", INTEGRATION, async ({ api }) => {
		const reader = api.as("user_reader");

		const settings = await reader.settings.update({
			changes: [
				{ name: "chatProvider", value: "claude" },
				{ name: "theme", value: "light" },
			],
		});

		expect(settings).toMatchObject({
			theme: "light",
			palette: DEFAULT_PALETTE,
			chatProvider: "claude",
		});
	});

	test(
		"keep the feed's choices, including the ones switched off",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");
			const changes: SettingChange[] = [
				{ name: "feedWindow", value: "week" },
				{ name: "feedSummaries", value: false },
				{ name: "hackerNews", value: false },
				{ name: "hackerNewsView", value: "best" },
			];

			await reader.settings.update({ changes });

			expect(await reader.settings.get()).toMatchObject({
				feedWindow: "week",
				feedSummaries: false,
				hackerNews: false,
				hackerNewsView: "best",
			});
		},
	);

	test(
		"are each reader's own",
		INTEGRATION,
		async ({ world: { alice, bob } }) => {
			await bob.client.settings.update({
				changes: [{ name: "theme", value: "auto" }, ...INDIA_DIGEST],
			});

			expect(await alice.client.settings.get()).toEqual({
				theme: alice.settings.theme,
				palette: { ...alice.palette, id: alice.paletteId, builtIn: false },
				chatProvider: alice.settings.chatProvider,
				paperNotifications: "off",
				digestTime: "08:00",
				timeZone: null,
				feedWindow: "month",
				feedSummaries: true,
				hackerNews: true,
				hackerNewsView: "top",
				saved: true,
			});
			expect(await bob.client.settings.get()).toMatchObject({
				theme: "auto",
				palette: { id: bob.settings.palette, builtIn: true },
				paperNotifications: "digest",
			});
		},
	);

	test(
		"answer NOT_FOUND for a palette the reader can't use",
		INTEGRATION,
		async ({ api }) => {
			await expect(
				api.as("user_reader").settings.update({
					changes: [{ name: "palette", value: unknownPaletteId }],
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
		},
	);

	test.for([
		["an unknown setting", [{ name: "fontSize", value: "large" }]],
		["an unknown theme", [{ name: "theme", value: "sepia" }]],
		["an unknown zone", [{ name: "timeZone", value: "Mars/Olympus_Mons" }]],
		["an empty zone", [{ name: "timeZone", value: "" }]],
		["a time past midnight", [{ name: "digestTime", value: "24:00" }]],
		["a time without a leading zero", [{ name: "digestTime", value: "8:00" }]],
		["an unknown mode", [{ name: "paperNotifications", value: "hourly" }]],
		["an unknown Hacker News view", [{ name: "hackerNewsView", value: "ask" }]],
		["no change", []],
		[
			"the same setting twice",
			[
				{ name: "theme", value: "dark" },
				{ name: "theme", value: "light" },
			],
		],
	] as const)("refuse %s", INTEGRATION, async ([, changes], { api }) => {
		await expect(
			api
				.as("user_reader")
				// @ts-expect-error: invalid on purpose
				.settings.update({ changes }),
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
	});

	test(
		"refuse a daily digest before the reader has a time zone",
		INTEGRATION,
		async ({ api, database }) => {
			await expect(
				api.as("user_reader").settings.update({
					changes: [{ name: "paperNotifications", value: "digest" }],
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			expect(await database.select().from(userSettings).all()).toEqual([]);
		},
	);
});

describe("notification settings", () => {
	test(
		"schedule the next digest in UTC from the reader's local time and zone",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");

			const saved = await reader.settings.update({ changes: INDIA_DIGEST });
			const { nextDigestAt } = await reader.notifications.schedule();

			expect(saved).toMatchObject({
				paperNotifications: "digest",
				timeZone: "Asia/Kolkata",
			});
			const next = new Date(nextDigestAt ?? "");
			expect(next.getTime()).toBeGreaterThan(Date.now());
			expect(next.getTime() - Date.now()).toBeLessThanOrEqual(86_400_000);
			expect(next.toISOString().slice(11)).toBe("02:30:00.000Z");
		},
	);

	test(
		"keep the next digest when only the look changes",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");
			await reader.settings.update({ changes: INDIA_DIGEST });
			const before = await reader.notifications.schedule();

			await reader.settings.update({
				changes: [{ name: "theme", value: "dark" }],
			});

			expect(await reader.notifications.schedule()).toEqual(before);
		},
	);

	test(
		"have no next digest unless digests are on",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");
			await reader.settings.update({ changes: INDIA_DIGEST });

			await reader.settings.update({
				changes: [{ name: "paperNotifications", value: "instant" }],
			});

			expect(await reader.notifications.schedule()).toEqual({
				nextDigestAt: null,
			});
		},
	);
});
