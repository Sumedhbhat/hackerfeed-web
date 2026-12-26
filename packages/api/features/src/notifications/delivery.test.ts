import { notifications, userSettings } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { dailyPapersEntry } from "../testing/data";
import { appUserIdOf, ingestEdition } from "../testing/seed";
import {
	deliverAt,
	EDITION,
	INDIA_DIGEST,
	inboxOf,
	NEXT_EDITION,
	settingsAt,
} from "./testing";

describe("instant notifications", () => {
	test(
		"tell a reader once about each ingested edition",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			const result = await deliverAt(database, "2026-06-21T00:05:00Z");

			expect(result.instant).toBe(1);
			expect((await inboxOf(database, reader))[0]?.id).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
			);
			expect(await inboxOf(database, reader)).toMatchObject([
				{
					kind: "new_papers",
					editionDate: EDITION,
					paperCount: 2,
					createdAt: "2026-06-21T00:05:00.000Z",
					read: false,
				},
			]);
		},
	);

	test(
		"are not repeated by a rerun of the job or of the ingestion",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T00:05:00Z");
			await ingestEdition({ database, huggingFace }, EDITION);
			await Promise.all([
				deliverAt(database, "2026-06-21T00:10:00Z"),
				deliverAt(database, "2026-06-21T00:10:00Z"),
			]);

			expect(await inboxOf(database, reader)).toHaveLength(1);
		},
	);

	test(
		"come once per edition, however many papers it has",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await ingestEdition({ database, huggingFace }, EDITION);
			await ingestEdition({ database, huggingFace }, NEXT_EDITION, [
				dailyPapersEntry({ arxivId: "2606.00003" }),
				dailyPapersEntry({ arxivId: "2606.00004" }),
				dailyPapersEntry({ arxivId: "2606.00005" }),
			]);
			await deliverAt(database, "2026-06-22T00:05:00Z");

			expect(
				(await inboxOf(database, reader)).map((item) =>
					item.kind === "story_alert"
						? null
						: [item.editionDate, item.paperCount],
				),
			).toEqual(
				expect.arrayContaining([
					[EDITION, 2],
					[NEXT_EDITION, 3],
				]),
			);
		},
	);

	test(
		"skip editions ingested before the reader turned them on",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const reader = await appUserIdOf(database, "user_reader");
			await ingestEdition({ database, huggingFace }, EDITION);
			await settingsAt(database, "2026-06-21T00:01:00Z").updateSettings(
				reader,
				{ ...INDIA_DIGEST, mode: "instant" },
			);

			await deliverAt(database, "2026-06-21T00:05:00Z");

			expect(await inboxOf(database, reader)).toEqual([]);
		},
	);

	test(
		"go only to readers who chose them",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const off = await appUserIdOf(database, "user_off");
			const digest = await appUserIdOf(database, "user_digest");
			const untouched = await appUserIdOf(database, "user_untouched");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(off, { ...INDIA_DIGEST, mode: "off" });
			await settings.updateSettings(digest, INDIA_DIGEST);

			await ingestEdition({ database, huggingFace }, EDITION);
			await deliverAt(database, "2026-06-21T00:05:00Z");

			for (const reader of [off, digest, untouched]) {
				expect(await inboxOf(database, reader)).toEqual([]);
			}
		},
	);
});

test(
	"notifications older than 90 days are deleted",
	INTEGRATION,
	async ({ database, huggingFace }) => {
		const reader = await appUserIdOf(database, "user_reader");
		await settingsAt(database, "2026-06-20T09:00:00Z").updateSettings(reader, {
			...INDIA_DIGEST,
			mode: "instant",
		});
		await ingestEdition({ database, huggingFace }, EDITION);
		await deliverAt(database, "2026-06-21T00:05:00Z");

		await deliverAt(database, "2026-09-19T00:04:00Z");
		expect(await database.select().from(notifications)).toHaveLength(1);
		await deliverAt(database, "2026-09-19T00:06:00Z");
		expect(await database.select().from(notifications)).toEqual([]);
	},
);

test(
	"the database refuses a digest time the clock doesn't have",
	INTEGRATION,
	async ({ database }) => {
		const reader = await appUserIdOf(database, "user_reader");

		await expect(
			database.insert(userSettings).values({
				appUserId: reader,
				paperNotifications: "digest",
				digestTime: "24:30",
				timeZone: "UTC",
			}),
		).rejects.toThrow();
	},
);
