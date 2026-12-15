import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import { ui } from "@hackerfeed/ui/testing/roles";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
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
	it("leaves a failed refetch behind cached favorites to the toast", async () => {
		apiMock.list.mockResolvedValueOnce({ items: [saved()], nextCursor: null });
		const { queryClient } = render(<Probe />);
		await screen.findByText(/Test Paper/);
		apiMock.list.mockRejectedValueOnce(new Error("offline"));

		await act(() =>
			queryClient.refetchQueries({ queryKey: ["paperFavorites"] }),
		);

		expect(
			queryClient.getQueryCache().findAll({ queryKey: ["paperFavorites"] })[0]
				?.state.status,
		).toBe("error");
		// The observer re-renders on the next macrotask.
		await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
		expect(
			screen.queryByText("Could not load favorites. Try again."),
		).toBeNull();
		expect(screen.getByText(/Test Paper/)).toBeTruthy();
	});

	it("loads every page at the maximum page size in server order", async () => {
		apiMock.list
			.mockResolvedValueOnce({ items: [saved()], nextCursor: "page-2" })
			.mockResolvedValueOnce({
				items: [saved({ arxivId: "2607.00002", title: "Second Paper" })],
				nextCursor: null,
			});

		render(<Probe />);

		await waitFor(() =>
			expect(screen.getByTestId("first").textContent).toContain("2"),
		);
		expect(apiMock.list).toHaveBeenCalledTimes(2);
		expect(apiMock.list).toHaveBeenNthCalledWith(
			1,
			{
				cursor: undefined,
				limit: 50,
			},
			{ signal: expect.any(AbortSignal) },
		);
		expect(apiMock.list).toHaveBeenNthCalledWith(
			2,
			{
				cursor: "page-2",
				limit: 50,
			},
			{ signal: expect.any(AbortSignal) },
		);
		expect(screen.getByTestId("items").textContent).toContain("Second Paper");
		const items = JSON.parse(screen.getByTestId("items").textContent ?? "[]");
		expect(items.map((item: SavedPaper) => item.arxivId)).toEqual([
			paper.arxivId,
			secondPaper.arxivId,
		]);
	});

	it("stops when pagination repeats a cursor", async () => {
		apiMock.list
			.mockResolvedValueOnce({ items: [], nextCursor: "repeat" })
			.mockResolvedValueOnce({ items: [], nextCursor: "repeat" });

		render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(2));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(apiMock.list).toHaveBeenCalledTimes(2);
		expect(screen.getByTestId("first").textContent).toContain("0");
		expect(
			screen.getByText("Could not load favorites. Try again."),
		).toBeTruthy();
	});

	it("does not automatically call the backend again after a next-page failure", async () => {
		apiMock.list
			.mockResolvedValueOnce({ items: [saved()], nextCursor: "page-2" })
			.mockRejectedValueOnce(new Error("offline"));

		render(<Probe />);
		await screen.findByText("Could not load favorites. Try again.");
		await new Promise((resolve) => setTimeout(resolve, 100));

		expect(apiMock.list).toHaveBeenCalledTimes(2);
	});

	it("refetches a completed multi-page traversal without treating cursors as repeated", async () => {
		apiMock.list
			.mockResolvedValueOnce({ items: [saved()], nextCursor: "page-2" })
			.mockResolvedValueOnce({
				items: [saved({ arxivId: secondPaper.arxivId })],
				nextCursor: null,
			})
			.mockResolvedValueOnce({ items: [saved()], nextCursor: "page-2" })
			.mockResolvedValueOnce({
				items: [saved({ arxivId: secondPaper.arxivId })],
				nextCursor: null,
			});

		const { queryClient } = render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(2));
		await queryClient.refetchQueries({ queryKey: ["paperFavorites"] });

		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(4));
		expect(
			screen.queryByText("Could not load favorites. Try again."),
		).toBeNull();
	});

	it("retries a repeated-cursor traversal after the server cursor is corrected", async () => {
		apiMock.list
			.mockResolvedValueOnce({ items: [], nextCursor: "repeat" })
			.mockResolvedValueOnce({ items: [], nextCursor: "repeat" })
			.mockResolvedValueOnce({ items: [saved()], nextCursor: "page-2" })
			.mockResolvedValueOnce({
				items: [saved({ arxivId: secondPaper.arxivId })],
				nextCursor: null,
			});

		render(<Probe />);
		await screen.findByText("Could not load favorites. Try again.");
		fireEvent.click(ui.button({ name: "refresh" }));

		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(4));
		await waitFor(() =>
			expect(screen.getByTestId("first").textContent).toContain("2"),
		);
		expect(
			screen.queryByText("Could not load favorites. Try again."),
		).toBeNull();
	});

	it("recovers from a list failure when retried", async () => {
		apiMock.list
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValueOnce({ items: [saved()], nextCursor: null });
		render(<Probe />);

		await screen.findByText("Could not load favorites. Try again.");
		fireEvent.click(ui.button({ name: "refresh" }));

		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toContain("Test Paper"),
		);
	});
});
