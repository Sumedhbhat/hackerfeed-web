import { ui } from "@hackerfeed/ui/testing/roles";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FavoritesPage } from "#/components/pages/FavoritesPage";
import { toggleFavorite } from "#/lib/favorites-store";
import { parseFavoritesSearch } from "#/routes/favorites";
import { expectNoAxeViolations } from "#/test/axe";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
	authMock,
	makeStory,
	savedPaper,
	setUpFavoritesTest,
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

describe("favorites route search", () => {
	it("keeps an explicit tab and drops missing or invalid values", () => {
		expect(parseFavoritesSearch({})).toEqual({});
		expect(parseFavoritesSearch({ type: "unknown" })).toEqual({});
		expect(parseFavoritesSearch({ type: "papers" })).toEqual({
			type: "papers",
		});
		expect(parseFavoritesSearch({ type: "stories" })).toEqual({
			type: "stories",
		});
	});
});

describe("FavoritesPage backend source of truth", () => {
	it("renders backend favorites with database count and saved order", async () => {
		authMock.user = { id: "workos-favorites-page-list" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 2, title: "Database newest saved", time: 10 }),
			makeStory({ id: 1, title: "Database oldest saved", time: 20 }),
		]);

		render(<FavoritesPage />);

		await waitFor(() => {
			expect(screen.getByText("Database newest saved")).toBeDefined();
		});

		expect(screen.getByText("Database oldest saved")).toBeDefined();
		expect(
			ui.all.heading({ level: 2 }).map((heading) => heading.textContent),
		).toEqual(["Database newest saved", "Database oldest saved"]);
	});

	it("moves focus to the row that takes an unsaved story's place", async () => {
		authMock.user = { id: "workos-favorites-page-focus" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 1, title: "First" }),
			makeStory({ id: 2, title: "Second" }),
			makeStory({ id: 3, title: "Third" }),
		]);
		render(<FavoritesPage />);

		const second = await ui.find.button({
			name: "Saved Second",
			pressed: true,
		});
		second.focus();
		fireEvent.click(second);

		// Focus moves to the next row's first control, its title link.
		await waitFor(() =>
			expect(document.activeElement?.textContent).toBe("Third"),
		);
	});

	it("offers Undo after unsaving, which puts the story back", async () => {
		authMock.user = { id: "workos-favorites-page-undo" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 1, title: "Keep" }),
			makeStory({ id: 2, title: "Oops" }),
		]);
		render(<FavoritesPage />);

		fireEvent.click(
			await ui.find.button({ name: "Saved Oops", pressed: true }),
		);
		const undo = await ui.find.button({
			name: "Undo",
		});
		fireEvent.click(undo);

		expect(apiMock.add).toHaveBeenCalledTimes(1);
		expect(apiMock.add).toHaveBeenCalledWith(
			expect.objectContaining({ id: 2, title: "Oops" }),
		);
		expect(
			await ui.find.button({ name: "Saved Oops", pressed: true }),
		).toBeTruthy();
		await waitFor(() => expect(ui.query.button({ name: /^Undo/ })).toBeNull());
	});

	it("puts focus on a paper's Saved button once Undo brings it back", async () => {
		authMock.user = { id: "paper-undo-user" };
		apiMock.paperList.mockResolvedValue({
			items: [
				savedPaper(),
				savedPaper({ arxivId: "2607.00002", title: "Older Paper" }),
			],
			nextCursor: null,
		});
		// The server takes a moment, so the row returns after Undo is gone.
		apiMock.paperAdd.mockImplementation(
			() => new Promise((resolve) => setTimeout(resolve, 150)),
		);
		render(<FavoritesPage activeType="papers" />);

		fireEvent.click(
			await ui.find.button({
				name: "Saved Older Paper",
				pressed: true,
			}),
		);
		const undo = await ui.find.button({ name: /^Undo/ });
		undo.focus();
		fireEvent.click(undo);

		await waitFor(() =>
			expect(document.activeElement).toBe(
				ui.button({ name: "Saved Older Paper" }),
			),
		);
	});

	it("has no axe violations with saved stories", async () => {
		authMock.user = { id: "workos-favorites-page-axe" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 1, title: "First" }),
			makeStory({ id: 2, title: "Second" }),
		]);
		const { container } = render(<FavoritesPage />);
		await ui.find.button({ name: "Saved First", pressed: true });
		await expectNoAxeViolations(container);
	});

	it("does not render local favorites after backend favorites load", async () => {
		toggleFavorite(makeStory({ id: 10, title: "Local saved story" }));
		authMock.user = { id: "workos-favorites-page-source" };
		apiMock.list.mockResolvedValue([
			makeStory({ id: 20, title: "Database saved story" }),
		]);

		render(<FavoritesPage />);

		await waitFor(() => {
			expect(screen.getByText("Database saved story")).toBeDefined();
		});

		expect(screen.queryByText("Local saved story")).toBeNull();
		expect(screen.queryByText(/saved in this collection/i)).toBeNull();
	});
});
