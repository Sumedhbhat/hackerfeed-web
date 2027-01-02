import type {
	PaperEdition,
	PaperFeedPaper,
} from "@hackerfeed/entity-state/papers";
import { ui } from "@hackerfeed/ui/testing/roles";
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import { PapersFeed } from "./PapersFeed";

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: null }),
}));

vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({
		papers: { edition: () => new Promise(() => undefined) },
	}),
}));

const paper = (
	rank: number,
	title: string,
	keyword: string,
): PaperFeedPaper => ({
	abstract: null,
	arxivId: `2606.0000${rank}`,
	authors: ["Ada Lovelace"],
	entryPublishedAt: "2026-06-21T12:00:00.000Z",
	githubRepo: null,
	keywords: [keyword],
	paperPublishedAt: "2026-06-21T10:00:00.000Z",
	paperUrl: `https://huggingface.co/papers/2606.0000${rank}`,
	projectPage: null,
	rank,
	summary: "A summary.",
	title,
	upvotes: 20,
});

const edition: PaperEdition = {
	editionDate: "2026-06-21",
	popularKeywords: [],
	papers: [
		paper(1, "Reasoning Paper", "reasoning"),
		paper(2, "Robotics Paper", "robotics"),
	],
};

afterEach(cleanup);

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
