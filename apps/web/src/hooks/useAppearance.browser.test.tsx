import {
	BUILT_IN_PALETTES,
	DEFAULT_PALETTE,
} from "@hackerfeed/entity-state/appearance";
import { DEFAULT_FEED_SETTINGS } from "@hackerfeed/entity-state/feed";
import type { Settings } from "@hackerfeed/entity-state/settings";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	appearanceStore,
	DEFAULT_APPEARANCE,
	LEGACY_MODE_KEY,
	showAppearance,
} from "#/lib/appearance/appearance";
import {
	chatProviderStore,
	useAppearance,
	useAppearanceSync,
	useChatProvider,
} from "./useAppearance";

const ember = BUILT_IN_PALETTES[1];
const authMock = vi.hoisted(() => ({
	isLoading: false,
	user: { id: "reader" } as { id: string } | null,
}));
const apiMock = vi.hoisted(() => ({ me: vi.fn(), update: vi.fn() }));

vi.mock("#/hooks/useAuthSession", () => ({ useAuthSession: () => authMock }));
vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({
		settings: { get: apiMock.me, update: apiMock.update },
	}),
}));

const account = (settings: Partial<Settings>): Settings => ({
	theme: "auto",
	palette: DEFAULT_PALETTE,
	chatProvider: "chatgpt",
	paperNotifications: "off",
	digestTime: "08:00",
	...DEFAULT_FEED_SETTINGS,
	timeZone: null,
	saved: true,
	...settings,
});

function renderWithQueries<T>(hook: () => T) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return renderHook(hook, {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
}

const renderAppearance = () =>
	renderWithQueries(() => {
		useAppearanceSync();
		return useAppearance();
	});

function deferredAccount() {
	let resolve: (account: Settings) => void = () => {};
	const promise = new Promise<Settings>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

const shownMode = () => document.documentElement.getAttribute("data-theme");

beforeEach(() => {
	authMock.user = { id: "reader" };
	apiMock.me.mockReset().mockResolvedValue(account({}));
	apiMock.update.mockReset().mockResolvedValue(account({}));
	showAppearance(DEFAULT_APPEARANCE);
	chatProviderStore.setState(() => "chatgpt");
	window.localStorage.clear();
});
afterEach(cleanup);

describe("useAppearanceSync", () => {
	it("shows this device's cached look first, then the account's, which wins", async () => {
		showAppearance({ mode: "light", palette: DEFAULT_PALETTE });
		appearanceStore.setState(() => DEFAULT_APPEARANCE);
		apiMock.me.mockResolvedValue(account({ theme: "dark", palette: ember }));

		const { result } = renderAppearance();

		expect(result.current.mode).toBe("light");
		await waitFor(() => expect(result.current.mode).toBe("dark"));
		expect(result.current.palette).toEqual(ember);
		expect(shownMode()).toBe("dark");
	});

	it("keeps the cached look when the account can't be loaded", async () => {
		showAppearance({ mode: "dark", palette: ember });
		apiMock.me.mockRejectedValue(new Error("offline"));

		const { result } = renderAppearance();

		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());
		expect(result.current).toMatchObject({ mode: "dark", palette: ember });
	});

	it("moves this browser's old mode to an account with no preferences, once", async () => {
		window.localStorage.setItem(LEGACY_MODE_KEY, "dark");
		apiMock.me.mockResolvedValue(account({ saved: false }));
		apiMock.update.mockResolvedValue(account({ theme: "dark" }));

		const { result } = renderAppearance();

		await waitFor(() => expect(result.current.mode).toBe("dark"));
		expect(apiMock.update).toHaveBeenCalledExactlyOnceWith({
			changes: [{ name: "theme", value: "dark" }],
		});
		expect(window.localStorage.getItem(LEGACY_MODE_KEY)).toBeNull();
	});

	it("drops the old mode when the account already has preferences", async () => {
		window.localStorage.setItem(LEGACY_MODE_KEY, "dark");
		apiMock.me.mockResolvedValue(account({ theme: "light" }));

		const { result } = renderAppearance();

		await waitFor(() =>
			expect(window.localStorage.getItem(LEGACY_MODE_KEY)).toBeNull(),
		);
		expect(result.current.mode).toBe("light");
		expect(apiMock.update).not.toHaveBeenCalled();
	});
});

describe("useAppearance", () => {
	it("shows a change at once and saves only what changed", async () => {
		apiMock.update.mockResolvedValue(account({ palette: ember }));
		const { result } = renderAppearance();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setPalette(ember));

		expect(result.current.palette).toEqual(ember);
		await waitFor(() =>
			expect(apiMock.update).toHaveBeenCalledWith({
				changes: [{ name: "palette", value: "ember" }],
			}),
		);
	});

	it("puts the old look back when the save fails", async () => {
		apiMock.update.mockRejectedValue(new Error("offline"));
		const { result } = renderAppearance();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setMode("dark"));
		expect(shownMode()).toBe("dark");

		await waitFor(() => expect(result.current.mode).toBe("auto"));
		expect(shownMode()).toBeNull();
	});

	it("saves quick changes one at a time, so the last one wins", async () => {
		const first = deferredAccount();
		apiMock.update
			.mockReturnValueOnce(first.promise)
			.mockResolvedValueOnce(account({ theme: "light" }));
		const { result } = renderAppearance();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setMode("dark"));
		act(() => result.current.setMode("light"));
		await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(1));
		first.resolve(account({ theme: "dark" }));

		await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(2));
		expect(apiMock.update).toHaveBeenLastCalledWith({
			changes: [{ name: "theme", value: "light" }],
		});
		await waitFor(() => expect(shownMode()).toBe("light"));
		expect(result.current.mode).toBe("light");
	});

	it("ignores an account fetch that started before the save", async () => {
		const stale = deferredAccount();
		apiMock.me.mockReturnValue(stale.promise);
		const saved = deferredAccount();
		apiMock.update.mockReturnValue(saved.promise);
		const { result } = renderAppearance();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setMode("dark"));
		await waitFor(() => expect(apiMock.update).toHaveBeenCalled());
		await act(async () => saved.resolve(account({ theme: "dark" })));
		await act(async () => stale.resolve(account({ theme: "light" })));

		expect(result.current.mode).toBe("dark");
		expect(shownMode()).toBe("dark");
	});

	it("changes only this device when signed out", () => {
		authMock.user = null;
		const { result } = renderAppearance();

		act(() => result.current.setMode("dark"));

		expect(result.current.mode).toBe("dark");
		expect(apiMock.me).not.toHaveBeenCalled();
		expect(apiMock.update).not.toHaveBeenCalled();
	});
});

const renderChatProvider = () =>
	renderWithQueries(() => {
		useAppearanceSync();
		return useChatProvider();
	});

describe("useChatProvider", () => {
	it("is the account's provider, ChatGPT until it loads", async () => {
		apiMock.me.mockResolvedValue(account({ chatProvider: "perplexity" }));
		const { result } = renderChatProvider();

		expect(result.current.chatProvider).toBe("chatgpt");
		await waitFor(() => expect(result.current.chatProvider).toBe("perplexity"));
	});

	it("shows a change at once and saves it", async () => {
		const saved = deferredAccount();
		apiMock.update.mockReturnValue(saved.promise);
		const { result } = renderChatProvider();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setChatProvider("claude"));

		expect(result.current.chatProvider).toBe("claude");
		await waitFor(() =>
			expect(apiMock.update).toHaveBeenCalledWith({
				changes: [{ name: "chatProvider", value: "claude" }],
			}),
		);
		await act(async () => saved.resolve(account({ chatProvider: "claude" })));
		expect(result.current.chatProvider).toBe("claude");
	});

	it("puts the old provider back when the save fails, even offline", async () => {
		apiMock.update.mockRejectedValue(new Error("offline"));
		const { result } = renderChatProvider();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());
		apiMock.me.mockRejectedValue(new Error("offline"));

		act(() => result.current.setChatProvider("grok"));
		expect(result.current.chatProvider).toBe("grok");

		await waitFor(() => expect(result.current.chatProvider).toBe("chatgpt"));
	});

	it("keeps a later choice on screen when an earlier save fails", async () => {
		const second = deferredAccount();
		apiMock.update
			.mockRejectedValueOnce(new Error("offline"))
			.mockReturnValueOnce(second.promise);
		const { result } = renderChatProvider();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setChatProvider("claude"));
		act(() => result.current.setChatProvider("grok"));

		await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(2));
		expect(result.current.chatProvider).toBe("grok");
		await act(async () => second.resolve(account({ chatProvider: "grok" })));
		expect(result.current.chatProvider).toBe("grok");
	});

	it("keeps the latest of quick changes on screen while earlier saves finish", async () => {
		const first = deferredAccount();
		const second = deferredAccount();
		apiMock.update
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		const { result } = renderChatProvider();
		await waitFor(() => expect(apiMock.me).toHaveBeenCalled());

		act(() => result.current.setChatProvider("claude"));
		act(() => result.current.setChatProvider("grok"));
		expect(result.current.chatProvider).toBe("grok");

		await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(1));
		await act(async () => first.resolve(account({ chatProvider: "claude" })));
		expect(result.current.chatProvider).toBe("grok");

		await waitFor(() => expect(apiMock.update).toHaveBeenCalledTimes(2));
		await act(async () => second.resolve(account({ chatProvider: "grok" })));
		expect(result.current.chatProvider).toBe("grok");
	});
});
