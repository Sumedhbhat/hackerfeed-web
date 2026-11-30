import { readingDaysOutputSchema } from "@hackerfeed/entity-state/analytics";
import { favoriteStoriesOutputSchema } from "@hackerfeed/entity-state/favorites";
import { paperFavoritesListOutputSchema } from "@hackerfeed/entity-state/paper-favorites";
import { paperEditionOutputSchema } from "@hackerfeed/entity-state/papers";
import { storiesLastViewedOutputSchema } from "@hackerfeed/entity-state/view-activity";
import { render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { storyRows } from "#/demo-data/database/stories";
import { snapshotPapers } from "#/demo-data/snapshot";
import { matchesFilters } from "#/lib/papers/presentation";
import { createDemoApi } from "./demo";

vi.mock("@workos-inc/authkit-react", () => ({
	useAuth: () => {
		throw new Error("Demo must not initialize WorkOS");
	},
	AuthKitProvider: () => {
		throw new Error("Demo must not mount WorkOS");
	},
}));
afterEach(() => vi.unstubAllEnvs());
// Starting sql.js and the backend once can take seconds on a busy machine.
beforeAll(async () => {
	await createDemoApi();
}, 30_000);

describe("fixture demo", () => {
	it("runs the API's routes over the fixtures in memory, shared by every client and reset by a reload", async () => {
		vi.stubEnv("VITE_DEMO_DATA", "true");
		const fetch = vi
			.spyOn(globalThis, "fetch")
			.mockRejectedValue(new Error("No backend"));
		const { createTrpcClient } = await import("./client");
		const first = createTrpcClient();
		const seed = favoriteStoriesOutputSchema.parse(
			await first.favorites.list.query(),
		);
		expect(seed).toHaveLength(3);
		await first.favorites.remove.mutate({ hnStoryId: seed[0].id });
		const second = createTrpcClient();
		expect(await second.favorites.list.query()).toHaveLength(2);
		await second.favorites.add.mutate(seed[0]);
		await second.favorites.add.mutate(seed[0]);
		expect(await first.favorites.list.query()).toHaveLength(3);
		await second.favorites.clear.mutate();
		expect(await first.favorites.list.query()).toEqual([]);
		await second.favorites.importLocal.mutate({ stories: [seed[0], seed[0]] });
		expect(
			(await first.favorites.list.query()).map((story) => story.id),
		).toEqual([seed[0].id]);
		expect(await (await createDemoApi())("favorites.list")).toHaveLength(3);
		expect(fetch).not.toHaveBeenCalled();
		fetch.mockRestore();
	});

	it("ends the seeded reading history today, with no view after now", async () => {
		const now = new Date(2026, 5, 15, 3);
		vi.useFakeTimers({ toFake: ["Date"], now });
		try {
			const api = await createDemoApi();
			const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
			const days = readingDaysOutputSchema.parse(
				await api("analytics.readingDays", { timeZone }),
			);
			expect(days.at(-1)).toMatchObject({
				date: new Intl.DateTimeFormat("en-CA", { timeZone }).format(now),
				stories: 6,
				papers: 4,
			});
			const views = storiesLastViewedOutputSchema.parse(
				await api("views.storiesLastViewed", {
					hnStoryIds: storyRows.map((story) => story.hnStoryId),
				}),
			);
			expect(views).toHaveLength(6);
			expect(views.filter(({ lastViewedAt }) => lastViewedAt > now)).toEqual(
				[],
			);
		} finally {
			vi.useRealTimers();
		}
	});

	it("serves the snapshot's paper edition, authors, keywords and saved papers", async () => {
		const api = await createDemoApi();
		const edition = paperEditionOutputSchema.parse(
			await api("papers.edition", {}),
		);
		expect(edition.papers).toHaveLength(snapshotPapers.length);
		const withKeywords = snapshotPapers.find(
			(paper) => paper.keywords.length > 0 && paper.authors.length > 0,
		);
		if (!withKeywords) throw new Error("snapshot has no paper with keywords");
		const served = edition.papers.find(
			(paper) => paper.arxivId === withKeywords.arxivId,
		);
		expect(served?.authors).toContain(withKeywords.authors[0]);
		const keyword = withKeywords.keywords[0]
			.trim()
			.toLowerCase()
			.replace(/\s+/g, " ");
		expect(served?.keywords).toContain(keyword);
		expect(
			edition.papers.some((paper) =>
				matchesFilters(paper, withKeywords.authors[0], keyword),
			),
		).toBe(true);
		const first = paperFavoritesListOutputSchema.parse(
			await api("paperFavorites.list", { limit: 1 }),
		);
		const second = paperFavoritesListOutputSchema.parse(
			await api("paperFavorites.list", { limit: 1, cursor: first.nextCursor }),
		);
		expect(second.items[0].arxivId).not.toBe(first.items[0].arxivId);
		await expect(
			api("paperFavorites.add", { arxivId: "9999.99999" }),
		).rejects.toThrow();
	});

	it("provides a fixed profile and local flags without WorkOS or HTTP", async () => {
		vi.stubEnv("VITE_DEMO_DATA", "true");
		const { AuthProvider } = await import("#/integrations/workos/provider");
		const { useAuthSession } = await import("#/hooks/useAuthSession");
		const { fetchFeatureFlags } = await import("#/lib/feature-flags/client");
		render(
			<AuthProvider>
				<span>Demo content</span>
			</AuthProvider>,
		);
		expect(screen.getByText("Demo content")).toBeTruthy();
		expect(renderHook(useAuthSession).result.current).toMatchObject({
			isLoading: false,
			user: { id: "demo-user", email: "demo@example.com" },
		});
		expect(await fetchFeatureFlags()).toEqual({});
	});
});
