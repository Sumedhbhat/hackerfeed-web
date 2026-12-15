import { ui } from "@hackerfeed/ui/testing/roles";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
	deferred,
	Probe,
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
	it("optimistically clears all papers and rolls back exact metadata and order on failure", async () => {
		const original = saved({
			abstract: "Exact abstract",
			savedAt: "2026-01-02T00:00:00.000Z",
		});
		const older = saved({
			arxivId: secondPaper.arxivId,
			title: secondPaper.title,
			savedAt: "2026-01-01T00:00:00.000Z",
		});
		const clear = deferred<void>();
		apiMock.list.mockResolvedValue({
			items: [original, older],
			nextCursor: null,
		});
		apiMock.clear.mockReturnValue(clear.promise);
		render(<Probe />);
		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toContain(
				"Exact abstract",
			),
		);

		fireEvent.click(ui.button({ name: "clear papers" }));
		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toBe("[]"),
		);
		expect(
			ui.button<HTMLButtonElement>({ name: "clear papers" }).disabled,
		).toBe(true);
		clear.reject(new Error("clear failed"));

		await screen.findByText(
			"Could not clear favorites. Refresh saved favorites, then try again.",
		);
		expect(JSON.parse(screen.getByTestId("items").textContent ?? "[]")).toEqual(
			[original, older],
		);
	});

	it("refuses to clear while a paper toggle is pending without diverging the cache", async () => {
		const original = saved();
		const remove = deferred<void>();
		apiMock.list.mockResolvedValue({ items: [original], nextCursor: null });
		apiMock.remove.mockReturnValue(remove.promise);
		render(<Probe />);
		await screen.findByText(/Test Paper/);

		fireEvent.click(ui.button({ name: "remove" }));
		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toBe("[]"),
		);
		const clearButton = ui.button<HTMLButtonElement>({
			name: "clear papers",
		});
		expect(clearButton.disabled).toBe(true);
		fireEvent.click(clearButton);
		expect(apiMock.clear).not.toHaveBeenCalled();

		remove.reject(new Error("remove failed"));
		await screen.findByText(/Could not update favorite/);
		expect(JSON.parse(screen.getByTestId("items").textContent ?? "[]")).toEqual(
			[original],
		);
		expect(apiMock.clear).not.toHaveBeenCalled();
	});

	it("shares one paper load across multiple consumers", async () => {
		apiMock.list.mockResolvedValue({ items: [saved()], nextCursor: null });
		render(
			<>
				<Probe />
				<Probe second />
			</>,
		);
		await waitFor(() =>
			expect(screen.getByTestId("second").textContent).toContain("1"),
		);
		expect(apiMock.list).toHaveBeenCalledTimes(1);
	});
});
