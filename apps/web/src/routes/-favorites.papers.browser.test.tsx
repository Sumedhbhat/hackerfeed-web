import { ui } from "@hackerfeed/ui/testing/roles";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FavoritesPage } from "#/components/pages/FavoritesPage";
import type { FavoritesType } from "#/routes/favorites";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
	authMock,
	RoutedFavorites,
	savedPaper,
	setUpFavoritesTest,
	UrlDrivenFavorites,
} from "./-favorites.support";

vi.mock("#/hooks/useAuthSession", async () => {
	const { authMock } = await import("./-favorites.support");
	return {
		useAuthSession: () => ({
			isLoading: authMock.isLoading,
			user: authMock.user,
		}),
	};
});

vi.mock("#/lib/rpc/client", async () => {
	const { apiMock } = await import("./-favorites.support");
	return {
		getApiClient: vi.fn(() => ({
			favorites: {
				add: apiMock.add,
				clear: apiMock.clear,
				list: apiMock.list,
				remove: apiMock.remove,
			},
			paperFavorites: {
				add: apiMock.paperAdd,
				clear: apiMock.paperClear,
				list: apiMock.paperList,
				remove: apiMock.paperRemove,
			},
		})),
	};
});

vi.mock("@tanstack/react-router", async () => ({
	createLink: (await import("#/test/createLinkMock")).createLinkMock,
	createFileRoute: () => (options: unknown) => options,
	Link: ({
		children,
		to,
		className,
	}: {
		children: React.ReactNode;
		to: string;
		className?: string;
	}) => (
		<a href={to} className={className}>
			{children}
		</a>
	),
}));

setUpFavoritesTest();

describe("FavoritesPage paper collection", () => {
	it("filters saved papers by title, author or topic", async () => {
		authMock.user = { id: "paper-search-user" };
		apiMock.paperList.mockResolvedValue({
			items: [
				savedPaper(),
				savedPaper({
					arxivId: "2607.00002",
					title: "Older Paper",
					authors: ["Grace Hopper"],
					keywords: ["robotics"],
					savedAt: "2026-07-10T00:00:00.000Z",
				}),
			],
			nextCursor: null,
		});
		render(<FavoritesPage activeType="papers" />);
		await screen.findByText("Older Paper");

		for (const search of ["older", "hopper", "robotics"]) {
			fireEvent.change(ui.searchbox({ name: "Search saved papers" }), {
				target: { value: search },
			});
			expect(screen.getByText("Older Paper")).toBeTruthy();
			expect(screen.queryByText("Saved Reasoning Paper")).toBeNull();
		}

		fireEvent.change(ui.searchbox({ name: "Search saved papers" }), {
			target: { value: "nothing like this" },
		});
		expect(screen.getByText(/No saved papers match/)).toBeTruthy();
		expect(
			await screen.findByText(
				"No saved papers match.",
				{ selector: "output" },
				{ timeout: 2000 },
			),
		).toBeTruthy();
	});

	it("renders canonical paper links in newest-saved order and removes with the star", async () => {
		authMock.user = { id: "paper-page-user" };
		apiMock.paperList.mockResolvedValue({
			items: [
				savedPaper(),
				savedPaper({
					arxivId: "2607.00002",
					title: "Older Paper",
					savedAt: "2026-07-10T00:00:00.000Z",
				}),
			],
			nextCursor: null,
		});
		render(<FavoritesPage activeType="papers" />);

		await screen.findByText("Saved Reasoning Paper");
		const headings = ui.all.heading({ level: 2 });
		expect(headings.map((heading) => heading.textContent)).toEqual([
			"Saved Reasoning Paper",
			"Older Paper",
		]);
		expect(
			ui.link({ name: "Saved Reasoning Paper" }).getAttribute("href"),
		).toBe("https://huggingface.co/papers/2607.00001");
		expect(
			ui.link({
				name: /chat with ai: saved reasoning paper/i,
			}),
		).toBeTruthy();
		expect(ui.all.link({ name: /project/i })).toHaveLength(2);
		expect(ui.all.link({ name: /code/i })).toHaveLength(2);

		fireEvent.click(
			ui.button({
				name: "Saved Saved Reasoning Paper",
				pressed: true,
			}),
		);
		await waitFor(() =>
			expect(apiMock.paperRemove).toHaveBeenCalledWith({
				arxivId: "2607.00001",
			}),
		);
		expect(screen.queryByText("Saved Reasoning Paper")).toBeNull();
		expect(
			await screen.findByText("Removed “Saved Reasoning Paper” from Saved"),
		).toBeTruthy();
	});

	it("clears only papers after confirmation", async () => {
		authMock.user = { id: "paper-clear-user" };
		apiMock.paperList.mockResolvedValue({
			items: [
				savedPaper(),
				savedPaper({ arxivId: "2607.00002", title: "Older Paper" }),
			],
			nextCursor: null,
		});
		render(<FavoritesPage activeType="papers" />);

		fireEvent.click(await ui.find.button({ name: "Clear papers" }));
		const dialog = await ui.find.alertdialog({
			name: "Clear all saved papers?",
		});
		expect(apiMock.paperClear).not.toHaveBeenCalled();
		fireEvent.click(ui.within(dialog).button({ name: "Clear" }));
		await waitFor(() => expect(apiMock.paperClear).toHaveBeenCalledTimes(1));
		expect(apiMock.clear).not.toHaveBeenCalled();
		expect(await screen.findByText("No saved papers yet")).toBeTruthy();
		// Clear is confirmed in a dialog, so its toast has no Undo.
		expect(await screen.findByText("Removed 2 from Saved")).toBeTruthy();
		expect(ui.query.button({ name: "Undo" })).toBeNull();
	});

	it("shows an initial paper load failure and recovers on refresh", async () => {
		authMock.user = { id: "paper-recovery-user" };
		apiMock.paperList
			.mockRejectedValueOnce(new Error("load failed"))
			.mockResolvedValueOnce({ items: [savedPaper()], nextCursor: null });
		render(<FavoritesPage activeType="papers" />);

		expect((await ui.find.alert()).textContent).toContain(
			"Could not load saved favorites.",
		);
		expect(screen.queryByText(/no saved papers yet/i)).toBeNull();
		fireEvent.click(ui.button({ name: "Refresh saved favorites" }));

		expect(await screen.findByText("Saved Reasoning Paper")).toBeTruthy();
		expect(apiMock.paperList).toHaveBeenCalledTimes(2);
		expect(ui.query.alert()).toBeNull();
	});

	it("shows saved papers loading, not an empty Saved page, while they load", async () => {
		authMock.user = { id: "favorites-slow-papers" };
		let resolve: (value: unknown) => void = () => undefined;
		apiMock.paperList.mockReturnValue(
			new Promise((done) => {
				resolve = done;
			}),
		);
		render(<FavoritesPage />);

		expect(await screen.findByText("Loading saved papers...")).toBeTruthy();
		expect(screen.queryByText("No saved stories yet")).toBeNull();

		resolve({ items: [savedPaper()], nextCursor: null });
		expect(await screen.findByText("Saved Reasoning Paper")).toBeTruthy();
	});

	it("shows a failed paper load instead of an empty Saved page", async () => {
		authMock.user = { id: "favorites-failed-papers" };
		apiMock.paperList.mockRejectedValue(new Error("load failed"));
		render(<FavoritesPage />);

		expect((await ui.find.alert()).textContent).toContain(
			"Could not load saved favorites.",
		);
		expect(screen.queryByText("No saved stories yet")).toBeNull();
	});

	it("opens the papers tab when only papers are saved, and still lets you pick Stories", async () => {
		authMock.user = { id: "favorites-default-tab" };
		apiMock.paperList.mockResolvedValue({
			items: [savedPaper()],
			nextCursor: null,
		});
		render(<RoutedFavorites />);

		const papers = await ui.find.tab({ name: "Papers 1" });
		await waitFor(() =>
			expect(papers.getAttribute("aria-selected")).toBe("true"),
		);

		const stories = ui.tab({ name: "Stories" });
		fireEvent.click(stories);
		await waitFor(() =>
			expect(stories.getAttribute("aria-selected")).toBe("true"),
		);
		expect(screen.getByText("No saved stories yet")).toBeTruthy();
	});

	it("exposes accessible URL-driven tabs", async () => {
		const onTypeChange = vi.fn();
		render(<UrlDrivenFavorites onTypeChange={onTypeChange} />);
		const stories = ui.tab({ name: /^Stories( \d+)?$/ });
		const papers = ui.tab({ name: /^Papers( \d+)?$/ });
		expect(stories.getAttribute("aria-selected")).toBe("true");
		expect(stories.getAttribute("tabindex")).toBe("0");
		expect(papers.getAttribute("tabindex")).toBe("-1");
		expect(ui.tabpanel().getAttribute("aria-labelledby")).toBe(stories.id);
		fireEvent.click(papers);
		expect(onTypeChange).toHaveBeenCalledWith("papers");
		await waitFor(() =>
			expect(ui.tabpanel().getAttribute("aria-labelledby")).toBe(papers.id),
		);

		const press = async (
			from: HTMLElement,
			key: string,
			to: HTMLElement,
			type: FavoritesType,
		) => {
			fireEvent.keyDown(from, { key });
			await waitFor(() => expect(document.activeElement).toBe(to));
			await waitFor(() => expect(onTypeChange).toHaveBeenLastCalledWith(type));
		};
		papers.focus();
		await press(papers, "Home", stories, "stories");
		await press(stories, "End", papers, "papers");
		await press(papers, "ArrowRight", stories, "stories");
		await press(stories, "ArrowLeft", papers, "papers");
	});
});
