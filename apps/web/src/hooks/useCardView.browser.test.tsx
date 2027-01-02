import { DEFAULT_PALETTE } from "@hackerfeed/entity-state/appearance";
import type { Settings } from "@hackerfeed/entity-state/settings";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCardView } from "./useCardView";

const apiMock = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }));

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: { id: "reader" } }),
}));
vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({ settings: apiMock }),
}));

const account = (cardView: boolean): Settings => ({
	theme: "auto",
	palette: DEFAULT_PALETTE,
	chatProvider: "chatgpt",
	paperNotifications: "off",
	digestTime: "08:00",
	timeZone: null,
	cardView,
	saved: true,
});

function deferredSave() {
	let resolve: (settings: Settings) => void = () => {};
	let reject: (error: Error) => void = () => {};
	const promise = new Promise<Settings>((done, fail) => {
		resolve = done;
		reject = fail;
	});
	return { promise, resolve, reject };
}

async function renderCardView() {
	const queryClient = new QueryClient();
	const { result } = renderHook(() => useCardView(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
	expect(result.current.cardView).toBeUndefined();
	await waitFor(() => expect(result.current.cardView).toBe(false));
	return result;
}

beforeEach(() => {
	apiMock.get.mockReset().mockResolvedValue(account(false));
	apiMock.update.mockReset();
});
afterEach(cleanup);

it("shows the latest of quick changes while earlier saves finish", async () => {
	const first = deferredSave();
	const second = deferredSave();
	apiMock.update
		.mockReturnValueOnce(first.promise)
		.mockReturnValueOnce(second.promise);
	const result = await renderCardView();

	act(() => result.current.setCardView(true));
	await waitFor(() => expect(result.current.cardView).toBe(true));
	act(() => result.current.setCardView(false));
	await waitFor(() => expect(result.current.cardView).toBe(false));

	await act(async () => first.resolve(account(true)));
	await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(2));
	expect(result.current.cardView).toBe(false);

	await act(async () => second.resolve(account(false)));
	expect(result.current.cardView).toBe(false);
});

it("goes back to the saved choice when the save fails", async () => {
	const save = deferredSave();
	apiMock.update.mockReturnValue(save.promise);
	const result = await renderCardView();

	act(() => result.current.setCardView(true));
	await waitFor(() => expect(result.current.cardView).toBe(true));
	await act(async () => save.reject(new Error("offline")));

	await waitFor(() => expect(result.current.cardView).toBe(false));
});
