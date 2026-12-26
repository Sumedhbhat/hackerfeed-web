import { describe, expect, test } from "vitest";
import { storyFeatures } from "./features";
import { chooseAlerts, type RecentStory } from "./policy";
import { suggestTopics } from "./suggestions";
import { matchesTopic, parseTopic } from "./topics";

const NOW = new Date("2026-12-16T12:00:00Z");
const HOUR = 3_600_000;

function story(
	hnStoryId: number,
	title: string,
	{
		url = null,
		points = 200,
		hoursOld = 2,
	}: { url?: string | null; points?: number; hoursOld?: number } = {},
): RecentStory {
	return {
		hnStoryId,
		title,
		url,
		points,
		commentCount: 10,
		postedAt: new Date(NOW.getTime() - hoursOld * HOUR),
	};
}

describe("story features", () => {
	test("are title words, adjacent pairs, the site and the kind", () => {
		expect(
			storyFeatures({
				title: "Show HN: A faster Rust compiler",
				url: "https://www.github.com/x/y",
			}).sort(),
		).toEqual(
			[
				"compiler",
				"faster",
				"faster rust",
				"kind:show",
				"rust",
				"rust compiler",
				"site:github.com",
			].sort(),
		);
	});

	test("ignore case and accents", () => {
		expect(storyFeatures({ title: "CAFÉ Rust", url: null })).toEqual(
			storyFeatures({ title: "café rust", url: null }),
		);
	});
});

describe("a followed topic", () => {
	test("reads a domain as a site and anything else as title words", () => {
		expect(parseTopic("https://www.LWN.net")).toEqual({
			kind: "site",
			normalized: "lwn.net",
		});
		expect(parseTopic("https://lwn.net/")).toEqual({
			kind: "site",
			normalized: "lwn.net",
		});
		expect(parseTopic("site:anthropic.com")).toEqual({
			kind: "site",
			normalized: "anthropic.com",
		});
		expect(parseTopic("  The Machine Learning ")).toEqual({
			kind: "term",
			normalized: "machine learning",
		});
		expect(parseTopic("the of")).toBeNull();
	});

	test("matches whole words in order, plural or not", () => {
		const topic = parseTopic("LLM agent");
		if (!topic) throw new Error("topic");
		expect(
			matchesTopic({ title: "Building LLM agents", url: null }, topic),
		).toBe(true);
		expect(matchesTopic({ title: "Agent for an LLM", url: null }, topic)).toBe(
			false,
		);
		expect(matchesTopic({ title: "LLMagent", url: null }, topic)).toBe(false);
	});

	test("matches a site and its subdomains only", () => {
		const topic = parseTopic("cloudflare.com");
		if (!topic) throw new Error("topic");
		const at = (url: string) => matchesTopic({ title: "x", url }, topic);
		expect(at("https://blog.cloudflare.com/post")).toBe(true);
		expect(at("https://notcloudflare.com/post")).toBe(false);
	});
});

describe("choosing alerts", () => {
	const rust = {
		...(parseTopic("rust") ?? { kind: "term" as const, normalized: "" }),
		label: "Rust",
	};
	const go = {
		...(parseTopic("go") ?? { kind: "term" as const, normalized: "" }),
		label: "Go",
	};

	test("sends fresh stories on followed topics past the points bar, highest first", () => {
		const decisions = chooseAlerts({
			stories: [
				story(1, "Rust 2.0 released", { points: 400 }),
				story(2, "Go generics", { points: 160 }),
				story(3, "Go is boring", { points: 100 }),
				story(4, "Rust in the kernel", { points: 500, hoursOld: 30 }),
				story(5, "Python news", { points: 900 }),
			],
			topics: [rust, go],
			minPoints: 150,
			remaining: 3,
			skipIds: new Set(),
			now: NOW,
		});
		expect(
			decisions.map((decision) => [
				decision.story.hnStoryId,
				decision.topic.label,
			]),
		).toEqual([
			[1, "Rust"],
			[2, "Go"],
		]);
	});

	test("sends one story per topic per run and never more than the budget left", () => {
		const stories = [
			story(1, "Rust one", { points: 300 }),
			story(2, "Rust two", { points: 250 }),
			story(3, "Go one", { points: 200 }),
		];
		const choose = (remaining: number) =>
			chooseAlerts({
				stories,
				topics: [rust, go],
				minPoints: 150,
				remaining,
				skipIds: new Set(),
				now: NOW,
			}).map((decision) => decision.story.hnStoryId);
		expect(choose(5)).toEqual([1, 3]);
		expect(choose(1)).toEqual([1]);
		expect(choose(0)).toEqual([]);
	});

	test("skips stories on a topic the reader hid", () => {
		expect(
			chooseAlerts({
				stories: [
					story(1, "Rust at Google"),
					story(2, "Rust elsewhere", { points: 150 }),
				],
				topics: [rust],
				mutedTopics: [
					parseTopic("google") ?? { kind: "term", normalized: "google" },
				],
				minPoints: 150,
				remaining: 3,
				skipIds: new Set(),
				now: NOW,
			}).map((decision) => decision.story.hnStoryId),
		).toEqual([2]);
	});

	test("skips stories already sent or opened", () => {
		expect(
			chooseAlerts({
				stories: [story(1, "Rust one"), story(2, "Rust two", { points: 150 })],
				topics: [rust],
				minPoints: 150,
				remaining: 3,
				skipIds: new Set([1]),
				now: NOW,
			}).map((decision) => decision.story.hnStoryId),
		).toEqual([2]);
	});
});

describe("topic suggestions", () => {
	const candidates = [
		...Array.from({ length: 10 }, (_, index) =>
			story(index + 1, `Rust tip ${index}`),
		),
		...Array.from({ length: 90 }, (_, index) =>
			story(index + 100, `Python note ${index}`),
		),
	];
	const reads = new Set([1, 2, 3, 4, 5, 6, 7, 100, 101, 102]);

	test("are topics read more often than the reader's base rate", () => {
		const [first] = suggestTopics(candidates, reads, new Set());
		expect(first).toMatchObject({
			label: "rust",
			kind: "term",
			seen: 10,
			read: 7,
		});
		expect(first?.lift).toBeGreaterThan(2);
		expect(
			suggestTopics(candidates, reads, new Set()).map(
				(suggestion) => suggestion.label,
			),
		).not.toContain("python");
	});

	test("leave out topics the reader already follows or hid", () => {
		expect(
			suggestTopics(candidates, reads, new Set(["term:rust"])).map(
				(suggestion) => suggestion.label,
			),
		).not.toContain("rust");
	});

	test("leave out a site too long to follow", () => {
		const longSite = `${"a".repeat(56)}.com`;
		const fromLongSite = Array.from({ length: 10 }, (_, index) =>
			story(index + 1, `Note ${index}`, {
				url: `https://${longSite}/${index}`,
			}),
		);
		expect(
			suggestTopics(
				[...fromLongSite, ...candidates.slice(10)],
				reads,
				new Set(),
			).map((suggestion) => suggestion.label),
		).not.toContain(longSite);
	});

	test("need a few reads before suggesting anything", () => {
		expect(suggestTopics(candidates, new Set([1, 2]), new Set())).toEqual([]);
	});
});
