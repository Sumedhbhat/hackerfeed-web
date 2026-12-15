import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import { ui } from "@hackerfeed/ui/testing/roles";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
	authMock,
	deferred,
	Probe,
	paper,
	saved,
	secondPaper,
	setUpPaperFavoritesTest,
} from "./usePaperFavorites.support";

vi.mock("#/hooks/useAuthSession", async () => {
	const { authMock } = await import("./usePaperFavorites.mocks");
	return { useAuthSession: () => ({ isLoading: false, user: authMock.user }) };
});

vi.mock("#/lib/rpc/client", async () => {
	const { apiMock } = await import("./usePaperFavorites.mocks");
	return {
		getApiClient: () => ({
			paperFavorites: {
				add: apiMock.add,
				list: apiMock.list,
				remove: apiMock.remove,
				clear: apiMock.clear,
			},
		}),
	};
});

setUpPaperFavoritesTest();

describe("usePaperFavorites", () => {
	it("reconciles an add that resolves before an older load", async () => {
		const load = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		apiMock.list.mockReturnValue(load.promise);
		render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(1));

		fireEvent.click(ui.button({ name: "add" }));
		await waitFor(() => expect(apiMock.add).toHaveBeenCalledTimes(1));
		load.resolve({ items: [], nextCursor: null });

		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toContain("Test Paper"),
		);
	});

	it("reconciles a remove that resolves before an older load", async () => {
		const load = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		apiMock.list.mockReturnValue(load.promise);
		render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(1));

		// The optimistic add establishes a saved item while the initial load remains stale.
		fireEvent.click(ui.button({ name: "add" }));
		await ui.find.button({ name: "remove" });
		fireEvent.click(ui.button({ name: "remove" }));
		await waitFor(() => expect(apiMock.remove).toHaveBeenCalledTimes(1));
		load.resolve({ items: [saved()], nextCursor: null });

		await waitFor(() => expect(ui.button({ name: "add" })).toBeTruthy());
		expect(screen.getByTestId("items").textContent).not.toContain("Test Paper");
	});

	it("optimistically adds and blocks duplicate mutation while pending", async () => {
		let resolveAdd: (() => void) | undefined;
		apiMock.add.mockReturnValue(
			new Promise<void>((resolve) => {
				resolveAdd = resolve;
			}),
		);
		render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());

		fireEvent.click(ui.button({ name: "add" }));
		await waitFor(() =>
			expect(ui.button<HTMLButtonElement>({ name: "remove" }).disabled).toBe(
				true,
			),
		);
		fireEvent.click(ui.button({ name: "remove" }));
		expect(apiMock.add).toHaveBeenCalledTimes(1);

		resolveAdd?.();
		await waitFor(() =>
			expect(ui.button<HTMLButtonElement>({ name: "remove" }).disabled).toBe(
				false,
			),
		);
	});

	it("optimistically removes a saved paper", async () => {
		const remove = deferred<void>();
		apiMock.list.mockResolvedValue({ items: [saved()], nextCursor: null });
		apiMock.remove.mockReturnValue(remove.promise);
		render(<Probe />);
		fireEvent.click(await ui.find.button({ name: "remove" }));

		await waitFor(() =>
			expect(ui.button<HTMLButtonElement>({ name: "add" }).disabled).toBe(true),
		);
		expect(apiMock.remove).toHaveBeenCalledWith({ arxivId: paper.arxivId });
		remove.resolve();
	});

	it("rolls failed add and remove mutations back exactly", async () => {
		apiMock.add.mockRejectedValueOnce(new Error("add failed"));
		const view = render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "add" }));
		await waitFor(() =>
			expect(ui.button<HTMLButtonElement>({ name: "add" }).disabled).toBe(
				false,
			),
		);

		cleanup();
		authMock.user = { id: `remove-${crypto.randomUUID()}` };
		apiMock.list.mockResolvedValue({ items: [saved()], nextCursor: null });
		apiMock.remove.mockRejectedValueOnce(new Error("remove failed"));
		view.unmount();
		render(<Probe />);
		fireEvent.click(await ui.find.button({ name: "remove" }));
		await waitFor(() =>
			expect(ui.button<HTMLButtonElement>({ name: "remove" }).disabled).toBe(
				false,
			),
		);
	});

	it("preserves exact metadata and ordering when a remove rolls back beside another mutation", async () => {
		const original = saved({
			abstract: "Original abstract",
			savedAt: "2026-01-02T03:04:05.000Z",
			summary: "Original summary",
		});
		const trailing = saved({
			arxivId: "2607.00003",
			savedAt: "2026-01-01T00:00:00.000Z",
			title: "Trailing Paper",
		});
		const remove = deferred<void>();
		const add = deferred<void>();
		apiMock.list.mockResolvedValue({
			items: [original, trailing],
			nextCursor: null,
		});
		apiMock.remove.mockReturnValue(remove.promise);
		apiMock.add.mockReturnValue(add.promise);
		render(<Probe />);
		await ui.find.button({ name: "remove" });

		fireEvent.click(ui.button({ name: "remove" }));
		fireEvent.click(ui.button({ name: "add second" }));
		add.resolve();
		remove.reject(new Error("remove failed"));

		await waitFor(() => expect(ui.button({ name: "remove" })).toBeTruthy());
		const items = JSON.parse(screen.getByTestId("items").textContent ?? "[]");
		expect(items).toHaveLength(3);
		expect(items.map((item: SavedPaper) => item.title)).toEqual([
			"Second Paper",
			"Test Paper",
			"Trailing Paper",
		]);
		expect(items[1]).toEqual(original);
	});

	it("rolls back only the failed concurrent add when cache starts undefined", async () => {
		const load = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		const firstAdd = deferred<void>();
		const secondAdd = deferred<void>();
		apiMock.list.mockReturnValue(load.promise);
		apiMock.add
			.mockReturnValueOnce(firstAdd.promise)
			.mockReturnValueOnce(secondAdd.promise);
		render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(1));

		fireEvent.click(ui.button({ name: "add" }));
		fireEvent.click(ui.button({ name: "add second" }));
		await waitFor(() => expect(apiMock.add).toHaveBeenCalledTimes(2));
		firstAdd.reject(new Error("first failed"));
		secondAdd.resolve();

		await waitFor(() => {
			const items = JSON.parse(screen.getByTestId("items").textContent ?? "[]");
			expect(items.map((item: SavedPaper) => item.arxivId)).toEqual([
				secondPaper.arxivId,
			]);
		});
		load.resolve({ items: [], nextCursor: null });
	});
});
