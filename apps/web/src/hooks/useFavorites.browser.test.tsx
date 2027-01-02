import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { ui } from "@hackerfeed/ui/testing/roles";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markFavoriteViewed, useFavorites } from "#/hooks/useFavorites";
import { clearAllFavorites, toggleFavorite } from "#/lib/favorites-store";

const authMock = vi.hoisted(() => ({
	isLoading: false,
	user: null as { id: string } | null,
}));

const apiMock = vi.hoisted(() => ({
	add: vi.fn(),
	clear: vi.fn(),
	list: vi.fn(),
	remove: vi.fn(),
	lastViewed: vi.fn(),
}));

const reportErrorMock = vi.hoisted(() => vi.fn());

vi.mock("@hackerfeed/error-policy", () => ({ reportError: reportErrorMock }));

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({
		isLoading: authMock.isLoading,
		user: authMock.user,
	}),
}));

vi.mock("#/lib/rpc/client", () => ({
	getApiClient: vi.fn(() => ({
		favorites: {
			add: apiMock.add,
			clear: apiMock.clear,
			list: apiMock.list,
			remove: apiMock.remove,
		},
		views: {
			storiesLastViewed: apiMock.lastViewed,
		},
	})),
}));

function makeStory(
	overrides: Partial<HackerNewsStoryRecord> = {},
): HackerNewsStoryRecord {
	return {
		by: "author42",
		descendants: 17,
		id: 12345,
		kids: [],
		score: 210,
		text: null,
		time: Math.floor(Date.now() / 1000) - 3600,
		title: "A Test Story Title",
		type: "story",
		url: "https://example.com/test-article",
		...overrides,
	};
}

function FavoritesProbe() {
	const favorites = useFavorites();

	return (
		<div>
			<p data-testid="count">{favorites.count}</p>
			<p data-testid="ready">{String(favorites.ready)}</p>
			<button
				type="button"
				onClick={() => favorites.toggleFavorite(makeStory({ id: 30 }))}
			>
				save story
			</button>
			<button type="button" onClick={favorites.clearAllFavorites}>
				clear
			</button>
			<ul>
				{favorites.getFavorites().map((story) => (
					<li key={story.id}>
						{story.title}
						{story.lastViewedAt
							? ` (viewed ${story.lastViewedAt.toISOString().slice(0, 10)})`
							: ""}
					</li>
				))}
			</ul>
		</div>
	);
}

beforeEach(() => {
	authMock.isLoading = false;
	authMock.user = null;
	apiMock.add.mockResolvedValue(undefined);
	apiMock.clear.mockResolvedValue(undefined);
	apiMock.list.mockResolvedValue([]);
	apiMock.remove.mockResolvedValue(undefined);
	apiMock.lastViewed.mockResolvedValue([]);
	localStorage.clear();
	clearAllFavorites();
	vi.clearAllMocks();
});

afterEach(() => {
	cleanup();
	authMock.isLoading = false;
	authMock.user = null;
	localStorage.clear();
	clearAllFavorites();
});

describe("useFavorites backend source of truth", () => {
	it("loads authenticated favorites from the backend and keeps their saved order", async () => {
		authMock.user = { id: "workos-use-favorites-list" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 2, title: "Saved newest", time: 10 }),
			makeStory({ id: 1, title: "Saved oldest", time: 20 }),
		]);

		render(<FavoritesProbe />);

		await waitFor(() => {
			expect(screen.getByTestId("count").textContent).toBe("2");
		});
		expect(ui.all.listitem().map((item) => item.textContent)).toEqual([
			"Saved newest",
			"Saved oldest",
		]);
	});

	it("does not use localStorage as source of truth after backend favorites load", async () => {
		toggleFavorite(makeStory({ id: 10, title: "Local saved story" }));
		authMock.user = { id: "workos-use-favorites-source" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 20, title: "Database saved story" }),
		]);

		render(<FavoritesProbe />);

		await waitFor(() => {
			expect(screen.getByText("Database saved story")).toBeDefined();
		});
		expect(screen.queryByText("Local saved story")).toBeNull();
		expect(screen.getByTestId("count").textContent).toBe("1");
	});

	it("marks a saved story viewed once the reader opens it, keeping the latest time", async () => {
		authMock.user = { id: "workos-use-favorites-viewed" };
		apiMock.list.mockResolvedValue([
			{ ...makeStory({ id: 40, title: "Saved unread" }), lastViewedAt: null },
		]);

		render(<FavoritesProbe />);
		await waitFor(() => {
			expect(screen.getByText("Saved unread")).toBeDefined();
		});

		act(() => markFavoriteViewed(40, new Date("2026-11-21T08:00:00Z")));
		act(() => markFavoriteViewed(40, new Date("2026-11-20T08:00:00Z")));

		expect(screen.getByText("Saved unread (viewed 2026-11-21)")).toBeDefined();
	});

	it("shows a newly saved story as viewed when the reader opened it before", async () => {
		authMock.user = { id: "workos-use-favorites-save-viewed" };
		apiMock.lastViewed.mockResolvedValue([
			{ hnStoryId: 30, lastViewedAt: new Date("2026-11-21T08:00:00Z") },
		]);

		render(<FavoritesProbe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "save story" }));

		await waitFor(() => {
			expect(
				screen.getByText("A Test Story Title (viewed 2026-11-21)"),
			).toBeDefined();
		});
		expect(apiMock.lastViewed).toHaveBeenCalledWith({ hnStoryIds: [30] });
	});

	it("rolls back and reports a save that fails", async () => {
		authMock.user = { id: "workos-use-favorites-save-fails" };
		const error = new Error("database down");
		apiMock.add.mockRejectedValue(error);

		render(<FavoritesProbe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "save story" }));

		await waitFor(() =>
			expect(reportErrorMock).toHaveBeenCalledWith(
				"Database favorite mutation failed",
				error,
				expect.objectContaining({
					action: "save",
					message: "Sorry, we couldn't save this story to your favorites.",
				}),
			),
		);
		expect(screen.getByTestId("count").textContent).toBe("0");
	});

	it("waits for a pending save before removing the same story", async () => {
		authMock.user = { id: "workos-use-favorites-serial" };
		let finishAdd: () => void = () => undefined;
		apiMock.add.mockReturnValue(
			new Promise<void>((resolve) => {
				finishAdd = resolve;
			}),
		);

		render(<FavoritesProbe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "save story" }));
		fireEvent.click(ui.button({ name: "save story" }));

		expect(screen.getByTestId("count").textContent).toBe("0");
		expect(apiMock.remove).not.toHaveBeenCalled();
		await act(async () => finishAdd());
		await waitFor(() =>
			expect(apiMock.remove).toHaveBeenCalledWith({ hnStoryId: 30 }),
		);
	});

	it("stays not ready while the saved list loads, even after a save", async () => {
		authMock.user = { id: "workos-use-favorites-ready" };
		let finishList: (stories: HackerNewsStoryRecord[]) => void = () =>
			undefined;
		apiMock.list.mockReturnValue(
			new Promise<HackerNewsStoryRecord[]>((resolve) => {
				finishList = resolve;
			}),
		);

		render(<FavoritesProbe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "save story" }));

		expect(screen.getByTestId("ready").textContent).toBe("false");
		await act(async () => finishList([]));
		expect(screen.getByTestId("ready").textContent).toBe("true");
	});

	it("leaves a story absent when its save and the removal after it both fail", async () => {
		authMock.user = { id: "workos-use-favorites-both-fail" };
		apiMock.add.mockRejectedValue(new Error("offline"));
		apiMock.remove.mockRejectedValue(new Error("offline"));

		render(<FavoritesProbe />);
		await waitFor(() =>
			expect(screen.getByTestId("ready").textContent).toBe("true"),
		);
		fireEvent.click(ui.button({ name: "save story" }));
		fireEvent.click(ui.button({ name: "save story" }));

		await waitFor(() => expect(reportErrorMock).toHaveBeenCalledTimes(2));
		expect(screen.getByTestId("count").textContent).toBe("0");
	});

	it("puts a story back where it was, still viewed, when its removal fails", async () => {
		authMock.user = { id: "workos-use-favorites-remove-fails" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 1, title: "Newest" }),
			{
				...makeStory({ id: 30, title: "Middle" }),
				lastViewedAt: new Date("2026-11-21T08:00:00Z"),
			},
			makeStory({ id: 2, title: "Oldest" }),
		]);
		apiMock.remove.mockRejectedValue(new Error("offline"));

		render(<FavoritesProbe />);
		await screen.findByText("Newest");
		fireEvent.click(ui.button({ name: "save story" }));
		expect(screen.getByTestId("count").textContent).toBe("2");

		await waitFor(() =>
			expect(ui.all.listitem().map((item) => item.textContent)).toEqual([
				"Newest",
				"Middle (viewed 2026-11-21)",
				"Oldest",
			]),
		);
	});

	it("clears after earlier saves and before later ones", async () => {
		authMock.user = { id: "workos-use-favorites-clear-order" };
		const sent: string[] = [];
		let finishFirst: () => void = () => undefined;
		apiMock.add.mockImplementation(() => {
			sent.push("add");
			return sent.length > 1
				? Promise.resolve()
				: new Promise<void>((resolve) => {
						finishFirst = resolve;
					});
		});
		apiMock.clear.mockImplementation(async () => {
			sent.push("clear");
		});

		render(<FavoritesProbe />);
		await waitFor(() =>
			expect(screen.getByTestId("ready").textContent).toBe("true"),
		);
		fireEvent.click(ui.button({ name: "save story" }));
		fireEvent.click(ui.button({ name: "clear" }));
		expect(screen.getByTestId("count").textContent).toBe("0");
		fireEvent.click(ui.button({ name: "save story" }));
		expect(sent).toEqual(["add"]);

		await act(async () => finishFirst());
		await waitFor(() => expect(sent).toEqual(["add", "clear", "add"]));
		expect(screen.getByTestId("count").textContent).toBe("1");
	});
});
