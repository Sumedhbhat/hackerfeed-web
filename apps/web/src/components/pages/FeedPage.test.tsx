import { DEFAULT_FEED_SETTINGS } from "@hackerfeed/entity-state/feed";
import type { RssItem } from "@hackerfeed/entity-state/rss-feeds";
import { ui } from "@hackerfeed/ui/testing/roles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", async () => ({
	createLink: (await import("#/test/createLinkMock")).createLinkMock,
}));
vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: { id: "reader" } }),
}));

const { getJson, listItems, settings } = vi.hoisted(() => ({
	getJson: vi.fn(),
	listItems: vi.fn(),
	settings: vi.fn(),
}));
vi.mock("@hackerfeed/runtime/http", () => ({
	http: {
		get: async (url: string) => Response.json(await getJson(url)),
	},
}));
vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({
		settings: { get: settings },
		rssFeeds: { items: listItems },
		favorites: { list: async () => [] },
		views: { storiesLastViewed: async () => [] },
	}),
}));

import { FeedPage } from "#/components/pages/FeedPage";
import {
	feedStoryIdsQueryOptions,
	storyQueryOptions,
} from "#/lib/hacker-news/queries";

const HOUR_MS = 3_600_000;
const hoursAgo = (hours: number) => Date.now() - hours * HOUR_MS;

/** Story `id` was posted `100 - id` hours ago. */
function serveHackerNews(ids: number[]) {
	getJson.mockImplementation(async (url: string) => {
		const id = Number(/item\/(\d+)/.exec(url)?.[1]);
		if (!id) return ids;
		return {
			id,
			type: "story",
			title: `Story ${id}`,
			url: `https://example.com/${id}`,
			time: Math.floor(hoursAgo(100 - id) / 1000),
		};
	});
}

const post = (title: string, hours: number): RssItem => ({
	id: title,
	feedId: "blog",
	feedTitle: "A Blog",
	title,
	url: null,
	summary: `About ${title}`,
	author: null,
	postedAt: new Date(hoursAgo(hours)),
});

function open() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
	});
	render(
		<QueryClientProvider client={client}>
			<FeedPage />
		</QueryClientProvider>,
	);
	return client;
}

const titles = () =>
	ui
		.within(ui.list({ name: "Stories" }))
		.queryAll.heading({ level: 2 })
		.map((heading) => heading.textContent);

beforeEach(() => {
	settings.mockResolvedValue({ ...DEFAULT_FEED_SETTINGS });
	listItems.mockResolvedValue([]);
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("mixes both sources newest first, whatever Hacker News ranks higher", async () => {
	serveHackerNews([90, 99, 95]);
	listItems.mockResolvedValue([post("Fresh post", 3), post("Old post", 50)]);
	open();

	await screen.findByText("Story 90");
	expect(titles()).toEqual([
		"Story 99",
		"Fresh post",
		"Story 95",
		"Story 90",
		"Old post",
	]);
	expect(screen.getAllByText("Hacker News")).toHaveLength(3);
	expect(screen.getAllByText("A Blog")).toHaveLength(2);
});

it("shows Hacker News without waiting for RSS", async () => {
	serveHackerNews([99]);
	listItems.mockReturnValue(new Promise(() => {}));
	open();

	expect(await screen.findByText("Story 99")).toBeDefined();
});

it("keeps what's on screen in place when more is loaded", async () => {
	serveHackerNews(Array.from({ length: 30 }, (_, index) => 99 - index));
	listItems.mockResolvedValue([post("Fresh post", 3), post("Later post", 20)]);
	open();
	await ui.find.button({ name: "Load 12 more" });
	const before = titles();
	expect(before).toHaveLength(12);

	fireEvent.click(ui.button({ name: "Load 12 more" }));

	await ui.find.button({ name: "Load 8 more" });
	expect(titles().slice(0, 12)).toEqual(before);
	expect(titles()).toHaveLength(24);
});

it("offers newer stories instead of inserting them", async () => {
	serveHackerNews([98, 97]);
	const client = open();
	await screen.findByText("Story 97");

	serveHackerNews([99, 98, 97]);
	await act(() =>
		client.refetchQueries({
			queryKey: feedStoryIdsQueryOptions("top").queryKey,
		}),
	);
	expect(titles()).toEqual(["Story 98", "Story 97"]);

	fireEvent.click(await ui.find.button({ name: "Show 1 new story" }));
	await screen.findByText("Story 99");
	expect(titles()).toEqual(["Story 99", "Story 98", "Story 97"]);
});

it("takes its stories from the chosen Hacker News view", async () => {
	serveHackerNews([99]);
	settings.mockResolvedValue({
		...DEFAULT_FEED_SETTINGS,
		hackerNewsView: "best",
	});
	open();

	await vi.waitFor(() =>
		expect(getJson).toHaveBeenCalledWith(
			expect.stringContaining("/beststories.json"),
		),
	);
});

it("shows only RSS, without summaries, when the reader chose that", async () => {
	settings.mockResolvedValue({
		...DEFAULT_FEED_SETTINGS,
		hackerNews: false,
		feedSummaries: false,
	});
	serveHackerNews([99]);
	listItems.mockResolvedValue([post("Fresh post", 3)]);
	open();

	await vi.waitFor(() => expect(titles()).toEqual(["Fresh post"]));
	expect(screen.queryByText("About Fresh post")).toBeNull();
});

it("points an empty feed to its settings", async () => {
	settings.mockResolvedValue({ ...DEFAULT_FEED_SETTINGS, hackerNews: false });
	open();

	expect(await screen.findByText("Your feed is empty.")).toBeDefined();
	expect(screen.getByText(/Hacker News is off/)).toBeDefined();
});

it("keeps RSS posts when Hacker News fails, and can retry", async () => {
	getJson.mockRejectedValue(new Error("down"));
	listItems.mockResolvedValue([post("Fresh post", 3)]);
	open();

	expect(
		await screen.findByText("Hacker News didn't load completely."),
	).toBeDefined();
	expect(titles()).toEqual(["Fresh post"]);

	serveHackerNews([99]);
	fireEvent.click(ui.button({ name: "Retry" }));
	await screen.findByText("Story 99");
	expect(titles()).toEqual(["Story 99", "Fresh post"]);
});

it("keeps RSS posts when every story in the batch fails", async () => {
	serveHackerNews([]);
	getJson.mockImplementation(async (url: string) => {
		if (url.includes("/item/")) throw new Error("down");
		return Array.from({ length: 30 }, (_, index) => 99 - index);
	});
	listItems.mockResolvedValue([post("Fresh post", 3)]);
	open();

	await vi.waitFor(() => expect(titles()).toEqual(["Fresh post"]));
	expect(ui.button({ name: "Retry" })).toBeDefined();
});

it("skips past a whole batch of deleted stories", async () => {
	const ids = Array.from({ length: 20 }, (_, index) => 99 - index);
	serveHackerNews(ids);
	const serve = getJson.getMockImplementation();
	getJson.mockImplementation(async (url: string) =>
		Number(/item\/(\d+)/.exec(url)?.[1]) > 87 ? null : serve?.(url),
	);
	open();

	expect(await screen.findByText("Story 87")).toBeDefined();
});

it("moves focus to the first story when the new ones are shown, even if already loaded", async () => {
	serveHackerNews([98, 97]);
	const client = open();
	await screen.findByText("Story 97");
	serveHackerNews([99, 98]);
	await client.prefetchQuery(storyQueryOptions(99));
	await act(() =>
		client.refetchQueries({
			queryKey: feedStoryIdsQueryOptions("top").queryKey,
		}),
	);

	fireEvent.click(await ui.find.button({ name: "Show 1 new story" }));

	await vi.waitFor(() =>
		expect(document.activeElement?.textContent).toBe("Story 99"),
	);
});

it("says so when no source answers", async () => {
	getJson.mockRejectedValue(new Error("down"));
	listItems.mockRejectedValue(new Error("down"));
	open();

	expect(await screen.findByText("Couldn't load your feed.")).toBeDefined();
});
