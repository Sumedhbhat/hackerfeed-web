import type { PaperEdition } from "@hackerfeed/entity-state/papers";
import { ui } from "@hackerfeed/ui/testing/roles";
import {
	act,
	cleanup,
	fireEvent,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "#/test/axe";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import { PapersFeed } from "./PapersFeed";

const authMock = vi.hoisted(() => ({ userId: "papers-page-user" }));
const apiMock = vi.hoisted(() => ({
	add: vi.fn(),
	latestEdition: vi.fn(),
	list: vi.fn(),
	remove: vi.fn(),
	viewPaper: vi.fn(),
}));

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({
		isLoading: false,
		user: authMock.userId ? { id: authMock.userId } : null,
	}),
}));

vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({
		papers: {
			edition: apiMock.latestEdition,
		},
		paperFavorites: {
			add: apiMock.add,
			list: apiMock.list,
			remove: apiMock.remove,
		},
		views: {
			paper: apiMock.viewPaper,
		},
	}),
}));

const emptyEdition: PaperEdition = {
	editionDate: "2026-06-22",
	popularKeywords: [],
	papers: [],
};

const edition: PaperEdition = {
	editionDate: "2026-06-21",
	popularKeywords: [
		{ keyword: "reasoning", paperCount: 1, totalUpvotes: 42 },
		{ keyword: "robotics", paperCount: 1, totalUpvotes: 20 },
	],
	papers: [
		{
			abstract: "The original abstract.",
			arxivId: "2606.00001",
			authors: ["Ada Lovelace", "Grace Hopper"],
			entryPublishedAt: "2026-06-21T12:00:00.000Z",
			githubRepo: "https://github.com/example/reasoning",
			keywords: ["reasoning"],
			paperPublishedAt: "2026-06-21T10:00:00.000Z",
			paperUrl: "https://huggingface.co/papers/2606.00001",
			projectPage: null,
			rank: 1,
			summary: "The AI summary.",
			title: "Reasoning Paper",
			upvotes: 42,
		},
		{
			abstract: null,
			arxivId: "2606.00002",
			authors: ["Katherine Johnson"],
			entryPublishedAt: "2026-06-21T11:00:00.000Z",
			githubRepo: null,
			keywords: ["robotics"],
			paperPublishedAt: "2026-06-21T09:00:00.000Z",
			paperUrl: "https://huggingface.co/papers/2606.00002",
			projectPage: null,
			rank: 2,
			summary: "Robot abstract.",
			title: "Robotics Paper",
			upvotes: 20,
		},
	],
};

beforeEach(() => {
	authMock.userId = `papers-page-${crypto.randomUUID()}`;
	apiMock.add.mockResolvedValue(undefined);
	apiMock.list.mockResolvedValue({ items: [], nextCursor: null });
	apiMock.remove.mockResolvedValue(undefined);
	apiMock.viewPaper.mockResolvedValue(undefined);
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("PapersFeed", () => {
	it("offers the next day only before the latest edition", async () => {
		apiMock.latestEdition.mockResolvedValue({
			...emptyEdition,
			editionDate: "2026-06-22",
		});
		const onFiltersChange = vi.fn();
		const { rerender } = render(
			<PapersFeed
				edition={edition}
				filters={{ date: "2026-06-21" }}
				onFiltersChange={onFiltersChange}
			/>,
		);

		const next = await ui.find.button({ name: "Next day" });
		await waitFor(() =>
			expect(next.getAttribute("aria-disabled")).not.toBe("true"),
		);
		next.focus();
		fireEvent.click(next);
		expect(onFiltersChange).toHaveBeenCalledWith(
			expect.objectContaining({ date: "2026-06-22" }),
		);

		rerender(
			<PapersFeed
				edition={{ ...edition, editionDate: "2026-06-22" }}
				filters={{ date: "2026-06-22" }}
				onFiltersChange={onFiltersChange}
			/>,
		);
		// aria-disabled, not disabled, so focus isn't dropped to the page.
		const latestNext = ui.button({ name: "Next day" });
		expect(latestNext.getAttribute("aria-disabled")).toBe("true");
		expect(document.activeElement).toBe(latestNext);
		onFiltersChange.mockClear();
		fireEvent.click(latestNext);
		expect(onFiltersChange).not.toHaveBeenCalled();
	});

	it("has no axe violations", async () => {
		const { container } = render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);
		await ui.find.button({ name: "Next day" });
		await expectNoAxeViolations(container);
	});

	it("shows the short summary and expands to the original abstract", () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		expect(screen.getByText("The AI summary.")).toBeTruthy();
		expect(screen.queryByText("The original abstract.")).toBeNull();
		// Only the paper with an abstract has more to show.
		expect(ui.all.button({ name: /Show more/ })).toHaveLength(1);

		fireEvent.click(ui.button({ name: /Show more/ }));

		expect(screen.getByText("The original abstract.")).toBeTruthy();
		expect(ui.button({ name: /Show less/ })).toBeTruthy();
	});

	it("shows placeholder papers while loading, whatever the filters", () => {
		render(
			<PapersFeed
				edition={undefined}
				filters={{ query: "robotics", topic: "reasoning" }}
				onFiltersChange={vi.fn()}
			/>,
		);

		expect(document.getElementById("papers-list")).not.toBeNull();
		expect(screen.queryByText("No papers match these filters.")).toBeNull();
	});

	it("filters papers by search text without rendering rank labels", () => {
		render(
			<PapersFeed
				edition={edition}
				filters={{ query: "robotics" }}
				onFiltersChange={vi.fn()}
			/>,
		);

		expect(ui.heading({ name: "Robotics Paper" })).toBeTruthy();
		expect(ui.query.heading({ name: "Reasoning Paper" })).toBeNull();
		expect(screen.queryByText("01")).toBeNull();
	});

	it("links paper titles directly to the paper URL", () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		const titleLink = ui.link({ name: "Reasoning Paper" });

		expect(titleLink.getAttribute("href")).toBe(
			"https://huggingface.co/papers/2606.00001",
		);
		expect(titleLink.getAttribute("target")).toBe("_blank");
		expect(ui.query.link({ name: /^Paper$/ })).toBeNull();
	});

	it("records only signed-in paper-title clicks", () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		fireEvent.click(ui.link({ name: "Reasoning Paper" }));

		expect(apiMock.viewPaper).toHaveBeenCalledWith({
			action: "read",
			arxivId: "2606.00001",
		});
	});

	it("records signed-in AI chat opens", () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		fireEvent.click(
			ui.link({
				name: "Chat with AI: Reasoning Paper",
			}),
		);

		expect(apiMock.viewPaper).toHaveBeenCalledWith({
			action: "chat_opened",
			arxivId: "2606.00001",
		});
	});

	it("does not record signed-out paper-title clicks", () => {
		authMock.userId = "";
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		fireEvent.click(ui.link({ name: "Reasoning Paper" }));

		expect(apiMock.viewPaper).not.toHaveBeenCalled();
	});

	it("leaves the paper link usable when background tracking fails", () => {
		apiMock.viewPaper.mockRejectedValueOnce(new Error("offline"));
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);
		const titleLink = ui.link({ name: "Reasoning Paper" });

		fireEvent.click(titleLink);

		expect(apiMock.viewPaper).toHaveBeenCalledTimes(1);
		expect(titleLink.getAttribute("href")).toBe(
			"https://huggingface.co/papers/2606.00001",
		);
		expect(titleLink.getAttribute("target")).toBe("_blank");
	});

	it("renders and toggles a compact paper favorite action without changing links", async () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		const save = ui.button({
			name: "Save Reasoning Paper",
		});
		expect(save.getAttribute("aria-pressed")).toBe("false");
		expect(save.textContent).toContain("Save");
		fireEvent.click(save);

		const remove = await ui.find.button({
			name: "Saved Reasoning Paper",
			pressed: true,
		});
		expect(remove.getAttribute("aria-pressed")).toBe("true");
		expect(apiMock.add).toHaveBeenCalledWith({ arxivId: "2606.00001" });
		expect(ui.link({ name: "Reasoning Paper" })).toBeTruthy();
		expect(
			ui.link({
				name: "Chat with AI: Reasoning Paper",
			}),
		).toBeTruthy();
	});

	it("hides favorite controls when signed out", () => {
		authMock.userId = "";
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		expect(screen.queryByLabelText(/Reasoning Paper.*favorites/)).toBeNull();
	});

	it("refreshes after a mutation failure without replaying the mutation", async () => {
		apiMock.add.mockRejectedValueOnce(new Error("offline"));
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);
		fireEvent.click(
			ui.button({
				name: "Save Reasoning Paper",
			}),
		);

		expect(
			await screen.findByText(
				"Could not update favorite. Refresh saved favorites, then use the star to try again.",
			),
		).toBeTruthy();
		const refresh = ui.button({
			name: "Refresh saved favorites",
		});
		expect(refresh.getAttribute("title")).toBe("Refresh saved favorites");
		fireEvent.click(refresh);

		await ui.find.button({
			name: "Save Reasoning Paper",
		});
		expect(apiMock.list).toHaveBeenCalledTimes(2);
		expect(apiMock.add).toHaveBeenCalledTimes(1);
	});

	it("opens the AI chat with paper discussion context", () => {
		render(
			<PapersFeed edition={edition} filters={{}} onFiltersChange={vi.fn()} />,
		);

		const discussLink = ui.link({
			name: "Chat with AI: Reasoning Paper",
		});
		const chatUrl = new URL(discussLink.getAttribute("href") ?? "");
		const prompt = chatUrl.searchParams.get("q") ?? "";

		expect(chatUrl.origin).toBe("https://chatgpt.com");
		expect(discussLink.getAttribute("target")).toBe("_blank");
		expect(prompt).toContain("I want to discuss this research paper");
		expect(prompt).toContain("Title: Reasoning Paper");
		expect(prompt).toContain(
			"Paper URL: https://huggingface.co/papers/2606.00001",
		);
		expect(prompt).toContain("Code: https://github.com/example/reasoning");
		expect(prompt).toContain(
			"Please help me understand the core idea, why it matters, and where its useful.",
		);
		expect(prompt).toContain(
			"I will be asking you a huge series of questions about this paper and want them answered.",
		);
		expect(prompt).not.toContain("Summary: The AI summary.");
		expect(prompt).not.toContain("Abstract: The original abstract.");
	});

	it("changes the selected edition date", () => {
		const onFiltersChange = vi.fn();
		render(
			<PapersFeed
				edition={edition}
				filters={{}}
				onFiltersChange={onFiltersChange}
			/>,
		);

		fireEvent.change(screen.getByLabelText("Choose edition date"), {
			target: { value: "2026-06-18" },
		});
		expect(onFiltersChange).not.toHaveBeenCalled();
		fireEvent.blur(screen.getByLabelText("Choose edition date"));

		expect(onFiltersChange).toHaveBeenCalledWith({
			date: "2026-06-18",
			topic: undefined,
		});
	});

	it("keeps the edition date picker active when an edition has no papers", () => {
		const onFiltersChange = vi.fn();
		render(
			<PapersFeed
				edition={emptyEdition}
				filters={{}}
				onFiltersChange={onFiltersChange}
			/>,
		);

		expect(
			screen.getByText("No papers are available for this edition."),
		).toBeTruthy();

		fireEvent.change(screen.getByLabelText("Choose edition date"), {
			target: { value: "2026-06-18" },
		});
		expect(onFiltersChange).not.toHaveBeenCalled();
		fireEvent.blur(screen.getByLabelText("Choose edition date"));

		expect(onFiltersChange).toHaveBeenCalledWith({
			date: "2026-06-18",
			topic: undefined,
		});
	});
});

describe("PapersFeed result count announcement", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const announced = () =>
		ui.all
			.status()
			.map((status) => status.textContent)
			.filter(Boolean);

	const feed = (query: string, papers = edition.papers) => (
		<PapersFeed
			edition={{ ...edition, papers }}
			filters={{ date: "2026-06-21", query }}
			onFiltersChange={vi.fn()}
		/>
	);

	it("stays quiet when the latest edition supplies its date on first load", () => {
		const props = { filters: {}, onFiltersChange: vi.fn() };
		const { rerender } = render(<PapersFeed {...props} edition={undefined} />);
		rerender(<PapersFeed {...props} edition={edition} />);
		act(() => vi.advanceTimersByTime(1000));
		expect(announced()).toEqual([]);
	});

	it("waits for real results when a search settles during loading", () => {
		const pending = (query: string) => (
			<PapersFeed
				edition={undefined}
				filters={{ date: "2026-06-21", query }}
				onFiltersChange={vi.fn()}
			/>
		);
		const { rerender } = render(pending(""));
		rerender(pending("robotics"));
		act(() => vi.advanceTimersByTime(1000));
		expect(screen.queryByText(/^\d+ papers?$/)).toBeNull();

		rerender(feed("robotics"));
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["1 paper"]);
	});

	it("still announces a search that loading interrupts", () => {
		const { rerender } = render(feed(""));
		rerender(feed("robotics"));
		act(() => vi.advanceTimersByTime(300));
		rerender(
			<PapersFeed
				edition={undefined}
				filters={{ date: "2026-06-21", query: "robotics" }}
				onFiltersChange={vi.fn()}
			/>,
		);
		act(() => vi.advanceTimersByTime(1000));
		expect(announced().filter((text) => text !== "Loading papers")).toEqual([]);

		rerender(feed("robotics"));
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["1 paper"]);
	});

	it("stays quiet on load and announces the count once a search settles", () => {
		const { rerender } = render(feed(""));
		act(() => vi.advanceTimersByTime(1000));
		expect(announced()).toEqual([]);

		rerender(feed("rea"));
		act(() => vi.advanceTimersByTime(300));
		rerender(feed("reaz"));
		act(() => vi.advanceTimersByTime(300));
		expect(announced()).toEqual([]);
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["No papers match these filters."]);

		rerender(feed("rea"));
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["1 paper"]);

		rerender(feed(""));
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["2 papers"]);
	});

	it("stays quiet when the list changes without a new search", () => {
		const { rerender } = render(feed("paper"));
		rerender(feed(""));
		act(() => vi.advanceTimersByTime(700));
		expect(announced()).toEqual(["2 papers"]);

		rerender(feed("", edition.papers.slice(0, 1)));
		act(() => vi.advanceTimersByTime(1000));
		expect(announced()).toEqual(["2 papers"]);
	});
});
