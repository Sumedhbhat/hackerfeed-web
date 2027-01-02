import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HackerNewsFeedKey } from "#/lib/hacker-news/queries";
import { StoryDeck } from "./StoryDeck";

const mocks = vi.hoisted(() => ({
	story: {} as HackerNewsStoryRecord,
	navigate: vi.fn(),
	recordStoryView: vi.fn(),
	toggleFavorite: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("@tanstack/react-router")>()),
	useNavigate: () => mocks.navigate,
}));
vi.mock("#/hooks/useFeed", () => ({
	useFeed: () => ({
		displayedIds: [mocks.story.id],
		storyQueries: [{ data: mocks.story }],
		hasMore: false,
		loadMore: vi.fn(),
	}),
}));
vi.mock("#/hooks/useStoriesLastViewed", () => ({
	useStoriesLastViewed: () => new Map(),
}));
vi.mock("#/hooks/useFavorites", () => ({
	useFavorites: () => ({
		ready: true,
		isFavorited: () => false,
		toggleFavorite: mocks.toggleFavorite,
	}),
}));
vi.mock("#/hooks/useViewActivity", () => ({
	useViewActivity: () => ({ recordStoryView: mocks.recordStoryView }),
}));

const openWindow = vi.spyOn(window, "open");

beforeEach(() => {
	mocks.navigate.mockReset();
	mocks.recordStoryView.mockReset();
	openWindow.mockReset().mockReturnValue(null);
});
afterEach(cleanup);

function read(title: string, url: string | null) {
	mocks.story = { id: 7, title, url } as HackerNewsStoryRecord;
	render(<StoryDeck feed={HackerNewsFeedKey.Top} />);
	fireEvent.click(screen.getByRole("button", { name: `Read: ${title}` }));
}

it.each(["A good article", "Show HN: A tool", "Ask HN: Is this right?"])(
	"opens the link of %s and records a read",
	(title) => {
		read(title, "https://a.example/");

		expect(openWindow).toHaveBeenCalledExactlyOnceWith(
			"https://a.example/",
			"_blank",
			"noopener,noreferrer",
		);
		expect(mocks.recordStoryView).toHaveBeenCalledExactlyOnceWith(
			mocks.story,
			"read",
		);
		expect(mocks.navigate).not.toHaveBeenCalled();
	},
);

it("opens the discussion of a post without a link and records that", () => {
	read("Ask HN: Why?", null);

	expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith({
		to: "/story/$storyId",
		params: { storyId: 7 },
	});
	expect(mocks.recordStoryView).toHaveBeenCalledExactlyOnceWith(
		mocks.story,
		"discussion_opened",
	);
	expect(openWindow).not.toHaveBeenCalled();
});

it("brings a card back when its save fails after the deck was closed", async () => {
	window.history.replaceState({ __TSR_key: "deck-entry" }, "");
	let finishSave: (stored: boolean) => void = () => undefined;
	mocks.toggleFavorite.mockReturnValue(
		new Promise<boolean>((resolve) => {
			finishSave = resolve;
		}),
	);
	mocks.story = { id: 7, title: "A good article" } as HackerNewsStoryRecord;
	const save = { name: "Save: A good article" };

	const { unmount } = render(<StoryDeck feed={HackerNewsFeedKey.Top} />);
	fireEvent.click(screen.getByRole("button", save));
	unmount();
	render(<StoryDeck feed={HackerNewsFeedKey.Top} />);
	expect(screen.queryByRole("button", save)).toBeNull();

	await act(async () => finishSave(false));
	expect(screen.getByRole("button", save)).toBeDefined();
	window.history.replaceState(null, "");
});
