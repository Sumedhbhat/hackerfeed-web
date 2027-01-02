import type { InterestOverview } from "@hackerfeed/entity-state/interest-alerts";
import { ui } from "@hackerfeed/ui/testing/roles";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "#/test/renderWithQueryClient";
import { AlertsPage } from "./AlertsPage";

const api = vi.hoisted(() => ({
	overview: vi.fn<() => Promise<InterestOverview>>(),
}));

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: { id: "reader" } }),
}));
vi.mock("#/hooks/useFeatureFlags", () => ({ useFeatureFlag: () => true }));
vi.mock("#/lib/rpc/client", () => ({
	getApiClient: () => ({ interestAlerts: api }),
}));
vi.mock("@tanstack/react-router", async () => ({
	createLink: (await import("#/test/createLinkMock")).createLinkMock,
	Navigate: () => null,
}));

const overview: InterestOverview = {
	settings: {
		enabled: false,
		sensitivity: "focused",
		dailyLimit: 1,
		lastCheckedAt: null,
	},
	topics: [
		{
			id: "rust",
			label: "rust",
			kind: "term",
			status: "followed",
			alertsSent: 0,
			alertsOpened: 0,
		},
	],
	suggestions: [],
};

afterEach(() => {
	cleanup();
	api.overview.mockReset();
});

it("offers no controls until the reader's alerts load", async () => {
	let load = (_: InterestOverview) => {};
	api.overview.mockReturnValue(
		new Promise((resolve) => {
			load = resolve;
		}),
	);
	renderWithQueryClient(<AlertsPage />);
	expect(screen.getByText("Loading alerts")).toBeTruthy();
	expect(ui.query.button({ name: "Follow" })).toBeNull();

	load(overview);
	expect(await screen.findByLabelText("Unfollow rust")).toBeTruthy();
	expect(ui.query.button({ name: "Unfollow machine learning" })).toBeNull();
});

it("offers a retry when the alerts can't load", async () => {
	api.overview.mockRejectedValue(new Error("offline"));
	renderWithQueryClient(<AlertsPage />);
	expect(await ui.find.button({ name: "Try again" })).toBeTruthy();
	expect(screen.queryByText("Loading alerts")).toBeNull();
});
