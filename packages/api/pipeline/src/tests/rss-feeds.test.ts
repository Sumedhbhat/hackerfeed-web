import { rssDocument } from "@hackerfeed/api-features/testing";
import { RSS_FEED_LIMIT } from "@hackerfeed/entity-state/rss-feeds";
import { rssFeeds } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "./support/test";

const FEED_URL = "https://feeds.example.com/systems.xml";

const SYSTEMS = rssDocument({
	items: [
		{
			guid: "a",
			title: "Older post",
			link: "https://systems.example.com/older",
			pubDate: "Mon, 14 Dec 2026 10:00:00 GMT",
		},
		{
			guid: "b",
			title: "Newer post",
			link: "https://systems.example.com/newer",
			pubDate: "Tue, 15 Dec 2026 10:00:00 GMT",
		},
	],
});

describe("checking a feed", () => {
	test(
		"previews it without saving anything",
		INTEGRATION,
		async ({ api, feeds, database }) => {
			feeds.publish("/systems.xml", SYSTEMS);

			const check = await api
				.as("user_alice")
				.rssFeeds.verify({ url: FEED_URL });

			expect(check).toMatchObject({
				ok: true,
				preview: {
					url: FEED_URL,
					title: "Systems Weekly",
					siteUrl: "https://systems.example.com/",
					itemCount: 2,
					latestItems: [{ title: "Newer post" }, { title: "Older post" }],
				},
			});
			expect(await database.select().from(rssFeeds).all()).toEqual([]);
		},
	);

	test.for([
		["a missing page", "/missing.xml", "http_error"],
		["an HTML page", "/page.html", "not_a_feed"],
	] as const)(
		"names the problem with %s",
		INTEGRATION,
		async ([, path, problem], { api, feeds }) => {
			feeds.publish("/page.html", "<!doctype html><p>Hello</p>", {
				headers: { "Content-Type": "text/html" },
			});

			await expect(
				api
					.as("user_alice")
					.rssFeeds.verify({ url: `https://feeds.example.com${path}` }),
			).resolves.toEqual({ ok: false, problem });
		},
	);

	test(
		"never requests a private address, even through a redirect",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.redirect("/moved.xml", "http://127.0.0.1/admin");
			const alice = api.as("user_alice");

			await expect(
				alice.rssFeeds.verify({ url: "http://localhost/feed.xml" }),
			).resolves.toEqual({ ok: false, problem: "blocked_address" });
			await expect(
				alice.rssFeeds.verify({ url: "https://feeds.example.com/moved.xml" }),
			).resolves.toEqual({ ok: false, problem: "blocked_address" });
			expect(feeds.requests.map((request) => request.url)).toEqual([
				"https://feeds.example.com/moved.xml",
			]);
		},
	);

	test(
		"follows a redirect to another feed address",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.redirect("/old.xml", "/systems.xml");
			feeds.publish("/systems.xml", SYSTEMS);

			await expect(
				api
					.as("user_alice")
					.rssFeeds.verify({ url: "https://feeds.example.com/old.xml" }),
			).resolves.toMatchObject({ ok: true, preview: { itemCount: 2 } });
		},
	);
});

describe("following a feed", () => {
	test(
		"stores it and shows its items newest first",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.publish("/systems.xml", SYSTEMS);
			const alice = api.as("user_alice");

			const added = await alice.rssFeeds.add({ url: FEED_URL });

			expect(added).toMatchObject({
				ok: true,
				feed: { title: "Systems Weekly", itemCount: 2, lastProblem: null },
			});
			expect(await alice.rssFeeds.list()).toMatchObject([
				{ url: FEED_URL, itemCount: 2 },
			]);
			expect(await alice.rssFeeds.items()).toMatchObject([
				{ title: "Newer post", feedTitle: "Systems Weekly" },
				{ title: "Older post", feedTitle: "Systems Weekly" },
			]);
		},
	);

	test(
		"dates a post by its first fetch when the feed gives no date, or one still to come",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.publish(
				"/systems.xml",
				rssDocument({
					items: [
						{ guid: "undated", title: "Undated" },
						{
							guid: "future",
							title: "Scheduled",
							pubDate: "Wed, 16 Dec 2099 10:00:00 GMT",
						},
						{
							guid: "dated",
							title: "Dated",
							pubDate: "Tue, 15 Dec 2026 10:00:00 GMT",
						},
					],
				}),
			);
			const alice = api.as("user_alice");
			const before = Date.now();

			await alice.rssFeeds.add({ url: FEED_URL });

			const items = await alice.rssFeeds.items();
			const posted = Object.fromEntries(
				items.map((item) => [item.title, item.postedAt.getTime()]),
			);
			expect(posted.Dated).toBe(Date.parse("2026-12-15T10:00:00Z"));
			expect(posted.Undated).toBeGreaterThanOrEqual(before);
			expect(posted.Undated).toBeLessThanOrEqual(Date.now());
			expect(posted.Scheduled).toBe(posted.Undated);
			expect(items.at(-1)?.title).toBe("Dated");
		},
	);

	test("once per reader", INTEGRATION, async ({ api, feeds }) => {
		feeds.publish("/systems.xml", SYSTEMS);
		const alice = api.as("user_alice");

		await alice.rssFeeds.add({ url: FEED_URL });

		await expect(alice.rssFeeds.add({ url: FEED_URL })).resolves.toEqual({
			ok: false,
			problem: "already_added",
		});
		await expect(
			api.as("user_bob").rssFeeds.add({ url: FEED_URL }),
		).resolves.toMatchObject({ ok: true });
	});

	test(`up to ${RSS_FEED_LIMIT} feeds`, INTEGRATION, async ({ api, feeds }) => {
		const alice = api.as("user_alice");
		for (let index = 0; index <= RSS_FEED_LIMIT; index += 1)
			feeds.publish(`/feed-${index}.xml`, SYSTEMS);
		for (let index = 0; index < RSS_FEED_LIMIT; index += 1)
			await expect(
				alice.rssFeeds.add({
					url: `https://feeds.example.com/feed-${index}.xml`,
				}),
			).resolves.toMatchObject({ ok: true });

		await expect(
			alice.rssFeeds.add({
				url: `https://feeds.example.com/feed-${RSS_FEED_LIMIT}.xml`,
			}),
		).resolves.toEqual({ ok: false, problem: "feed_limit" });
	});
});

describe("refreshing a feed", () => {
	test(
		"brings in new items, updates changed ones and keeps known dates",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.publish("/systems.xml", SYSTEMS);
			const alice = api.as("user_alice");
			const added = await alice.rssFeeds.add({ url: FEED_URL });
			if (!added.ok) throw new Error("feed not added");
			feeds.publish(
				"/systems.xml",
				rssDocument({
					items: [
						{
							guid: "c",
							title: "Newest post",
							pubDate: "Wed, 16 Dec 2026 10:00:00 GMT",
						},
						{ guid: "b", title: "Newer post (edited)" },
					],
				}),
			);

			await expect(
				alice.rssFeeds.refresh({ feedId: added.feed.id }),
			).resolves.toMatchObject({ itemCount: 3, lastProblem: null });
			expect((await alice.rssFeeds.items()).map((item) => item.title)).toEqual([
				"Newest post",
				"Newer post (edited)",
				"Older post",
			]);
		},
	);

	test(
		"keeps its items and notes the problem when the feed breaks",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.publish("/systems.xml", SYSTEMS);
			const alice = api.as("user_alice");
			const added = await alice.rssFeeds.add({ url: FEED_URL });
			if (!added.ok) throw new Error("feed not added");
			feeds.publish("/systems.xml", "gone", { status: 410 });

			await expect(
				alice.rssFeeds.refresh({ feedId: added.feed.id }),
			).resolves.toMatchObject({ itemCount: 2, lastProblem: "http_error" });
		},
	);
});

test(
	"refreshing a feed removed mid-fetch answers not found",
	INTEGRATION,
	async ({ api, feeds }) => {
		feeds.publish("/systems.xml", SYSTEMS);
		const alice = api.as("user_alice");
		const added = await alice.rssFeeds.add({ url: FEED_URL });
		if (!added.ok) throw new Error("feed not added");
		feeds.beforeNextResponse(() =>
			alice.rssFeeds.remove({ feedId: added.feed.id }),
		);

		await expect(
			alice.rssFeeds.refresh({ feedId: added.feed.id }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
	},
);

describe("another reader's feeds", () => {
	test(
		"can't be seen, refreshed or removed",
		INTEGRATION,
		async ({ api, feeds }) => {
			feeds.publish("/systems.xml", SYSTEMS);
			const added = await api.as("user_alice").rssFeeds.add({ url: FEED_URL });
			if (!added.ok) throw new Error("feed not added");
			const bob = api.as("user_bob");

			expect(await bob.rssFeeds.list()).toEqual([]);
			expect(await bob.rssFeeds.items()).toEqual([]);
			await expect(
				bob.rssFeeds.refresh({ feedId: added.feed.id }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				bob.rssFeeds.update({ feedId: added.feed.id, enabled: false }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await bob.rssFeeds.remove({ feedId: added.feed.id });

			expect(await api.as("user_alice").rssFeeds.list()).toMatchObject([
				{ enabled: true },
			]);
		},
	);
});

test(
	"switching a feed off hides its items until it is back on",
	INTEGRATION,
	async ({ api, feeds }) => {
		feeds.publish("/systems.xml", SYSTEMS);
		const alice = api.as("user_alice");
		const added = await alice.rssFeeds.add({ url: FEED_URL });
		if (!added.ok) throw new Error("feed not added");
		const { id: feedId } = added.feed;

		await expect(
			alice.rssFeeds.update({ feedId, enabled: false }),
		).resolves.toMatchObject({ enabled: false, itemCount: 2 });
		expect(await alice.rssFeeds.items()).toEqual([]);

		await alice.rssFeeds.update({ feedId, enabled: true });
		expect(await alice.rssFeeds.items()).toHaveLength(2);
	},
);

test(
	"removing a feed removes its items",
	INTEGRATION,
	async ({ api, feeds }) => {
		feeds.publish("/systems.xml", SYSTEMS);
		const alice = api.as("user_alice");
		const added = await alice.rssFeeds.add({ url: FEED_URL });
		if (!added.ok) throw new Error("feed not added");

		await alice.rssFeeds.remove({ feedId: added.feed.id });

		expect(await alice.rssFeeds.list()).toEqual([]);
		expect(await alice.rssFeeds.items()).toEqual([]);
	},
);
