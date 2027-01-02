import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { RssItem } from "@hackerfeed/entity-state/rss-feeds";
import { describe, expect, it } from "vitest";
import { newestFirst, newestStoryIds, postsWithin } from "./timeline";

const NOW = Date.parse("2027-01-02T12:00:00Z");
const HOUR_MS = 3_600_000;

const story = (id: number, hoursAgo: number) => ({
	id,
	story: {
		id,
		time: (NOW - hoursAgo * HOUR_MS) / 1000,
	} as HackerNewsStoryRecord,
});

const post = (id: string, hoursAgo: number) =>
	({ id, postedAt: new Date(NOW - hoursAgo * HOUR_MS) }) as RssItem;

const keys = (rows: { key: string }[]) => rows.map(({ key }) => key);

const ALL = { limit: 12, moreStories: false };

describe("the feed's order", () => {
	it("is newest first whatever the source, with no balancing between them", () => {
		const { rows } = newestFirst(
			[story(9, 1), story(8, 5), story(7, 9)],
			[post("a", 2), post("b", 3), post("c", 4), post("d", 20)],
			ALL,
		);

		expect(keys(rows)).toEqual([
			"hn-9",
			"rss-a",
			"rss-b",
			"rss-c",
			"hn-8",
			"hn-7",
			"rss-d",
		]);
	});

	it("only adds rows at the end when more is loaded", () => {
		const slots = Array.from({ length: 24 }, (_, i) => story(100 - i, i));
		const posts = Array.from({ length: 10 }, (_, i) =>
			post(`p${i}`, i * 3 + 0.5),
		);
		const first = newestFirst(slots.slice(0, 12), posts, {
			limit: 12,
			moreStories: true,
		});
		const more = newestFirst(slots, posts, { limit: 24, moreStories: false });

		expect(first.rows).toHaveLength(12);
		expect(more.rows.slice(0, 12)).toEqual(first.rows);
	});

	it("holds back everything after a story whose time isn't known yet", () => {
		const { rows } = newestFirst(
			[story(9, 1), { id: 8, story: undefined }, story(7, 9)],
			[post("a", 0.5), post("b", 3)],
			ALL,
		);

		expect(keys(rows)).toEqual([
			"rss-a",
			"hn-9",
			"pending-2",
			"pending-3",
			"pending-4",
		]);
	});

	it("skips deleted stories, and doesn't jump to older posts while more stories are left", () => {
		const slots = [story(9, 1), { id: 8, story: null }];
		const posts = [post("old", 50)];

		expect(
			keys(newestFirst(slots, posts, { limit: 3, moreStories: true }).rows),
		).toEqual(["hn-9"]);
		expect(keys(newestFirst(slots, posts, ALL).rows)).toEqual([
			"hn-9",
			"rss-old",
		]);
	});
});

it("takes only the upper part of the Top ranking, newest first", () => {
	const ranked = Array.from({ length: 500 }, (_, rank) => 1000 + rank);

	const top = newestStoryIds("top", ranked);

	expect(top).toHaveLength(60);
	expect(top[0]).toBe(1059);
	expect(newestStoryIds("new", ranked)).toHaveLength(500);
});

it.for([
	["week", ["recent"]],
	["month", ["recent", "last-week"]],
	["any", ["recent", "last-week", "last-year"]],
] as const)("the %s window", ([window, expected]) => {
	const posts = [
		post("recent", 24),
		post("last-week", 24 * 10),
		post("last-year", 24 * 300),
	];
	expect(postsWithin(posts, window, NOW).map(({ id }) => id)).toEqual(expected);
});
