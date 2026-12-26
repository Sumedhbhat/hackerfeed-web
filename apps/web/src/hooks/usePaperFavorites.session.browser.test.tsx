import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import { ui } from "@hackerfeed/ui/testing/roles";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient as render } from "#/test/renderWithQueryClient";
import {
	apiMock,
	authMock,
	deferred,
	Probe,
	saved,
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
	it("resets and reloads when the authenticated user changes or signs out", async () => {
		apiMock.list.mockResolvedValue({ items: [saved()], nextCursor: null });
		const view = render(<Probe />);
		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toContain("Test Paper"),
		);

		authMock.user = { id: `other-${crypto.randomUUID()}` };
		apiMock.list.mockResolvedValue({ items: [], nextCursor: null });
		view.rerender(<Probe />);
		await waitFor(() =>
			expect(screen.getByTestId("first").textContent).not.toContain(
				"Test Paper",
			),
		);
		expect(apiMock.list).toHaveBeenCalledTimes(2);

		authMock.user = null;
		view.rerender(<Probe />);
		expect(screen.getByTestId("first").textContent).toContain("0");
	});

	it("ignores stale load and mutation completions after sign-out", async () => {
		const load = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		const add = deferred<void>();
		apiMock.list.mockReturnValue(load.promise);
		apiMock.add.mockReturnValue(add.promise);
		const view = render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalled());
		fireEvent.click(ui.button({ name: "add" }));

		authMock.user = null;
		view.rerender(<Probe />);
		load.resolve({ items: [saved()], nextCursor: null });
		add.resolve();

		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).toBe("[]"),
		);
	});

	it("ignores stale load and mutation completions after a user switch", async () => {
		const oldLoad = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		const oldAdd = deferred<void>();
		apiMock.list.mockReturnValueOnce(oldLoad.promise);
		apiMock.add.mockReturnValue(oldAdd.promise);
		const view = render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(1));
		fireEvent.click(ui.button({ name: "add" }));

		authMock.user = { id: `new-${crypto.randomUUID()}` };
		apiMock.list.mockResolvedValueOnce({
			items: [saved({ arxivId: "new-user-paper", title: "New User Paper" })],
			nextCursor: null,
		});
		view.rerender(<Probe />);
		await screen.findByText(/New User Paper/);
		oldLoad.resolve({ items: [saved()], nextCursor: null });
		oldAdd.resolve();

		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).not.toContain(
				"Test Paper",
			),
		);
		expect(screen.getByTestId("items").textContent).toContain("New User Paper");
	});

	it("isolates stale completions when the same user signs out and reauthenticates", async () => {
		const oldLoad = deferred<{ items: SavedPaper[]; nextCursor: null }>();
		const sameUser = authMock.user;
		apiMock.list.mockReturnValueOnce(oldLoad.promise);
		const view = render(<Probe />);
		await waitFor(() => expect(apiMock.list).toHaveBeenCalledTimes(1));

		authMock.user = null;
		view.rerender(<Probe />);
		await waitFor(() =>
			expect(screen.getByTestId("first").dataset.canFavorite).toBe("false"),
		);
		authMock.user = sameUser;
		apiMock.list.mockResolvedValueOnce({
			items: [saved({ arxivId: "reauth-paper", title: "Reauth Paper" })],
			nextCursor: null,
		});
		view.rerender(<Probe />);
		await screen.findByText(/Reauth Paper/);
		oldLoad.resolve({ items: [saved()], nextCursor: null });

		await waitFor(() =>
			expect(screen.getByTestId("items").textContent).not.toContain(
				"Test Paper",
			),
		);
	});
});
