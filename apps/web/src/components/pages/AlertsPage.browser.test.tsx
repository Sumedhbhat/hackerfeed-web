import type { InterestOverview } from "@hackerfeed/entity-state/interest-alerts";
import { ui } from "@hackerfeed/ui/testing/roles";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "#/test/renderWithQueryClient";
import { AlertsPage } from "./AlertsPage";

const query = vi.hoisted(() => ({
	data: undefined as InterestOverview | undefined,
	isError: false,
}));

vi.mock("#/hooks/useFeatureFlags", () => ({ useFeatureFlag: () => true }));
vi.mock("#/hooks/useInterestAlerts", () => ({
	useInterestOverview: () => ({ ...query }),
	useInterestAlertActions: () => ({
		updateSettings: {},
		saveTopic: {},
		removeTopic: {},
	}),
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
	query.data = undefined;
	query.isError = false;
});

it("offers no controls until the reader's alerts load", () => {
	const { rerender } = renderWithQueryClient(<AlertsPage />);
	expect(screen.getByText("Loading alerts")).toBeTruthy();
	expect(ui.query.button({ name: "Follow" })).toBeNull();

	query.data = overview;
	rerender(<AlertsPage />);
	expect(ui.button({ name: "Unfollow rust" })).toBeTruthy();
	expect(ui.query.button({ name: "Unfollow machine learning" })).toBeNull();
});

it("offers a retry when the alerts can't load", () => {
	query.isError = true;
	renderWithQueryClient(<AlertsPage />);
	expect(ui.button({ name: "Try again" })).toBeTruthy();
	expect(screen.queryByText("Loading alerts")).toBeNull();
});
