import { readingDaysOutputSchema } from "@hackerfeed/entity-state/analytics";
import { favoriteStoriesOutputSchema } from "@hackerfeed/entity-state/favorites";
import { featureFlagNames } from "@hackerfeed/entity-state/feature-flags";
import { paperFavoritesListOutputSchema } from "@hackerfeed/entity-state/paper-favorites";
import { paperEditionOutputSchema } from "@hackerfeed/entity-state/papers";
import { storiesLastViewedOutputSchema } from "@hackerfeed/entity-state/view-activity";
import { render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { dailyPapers } from "#/demo-data/entities/daily-papers";
import * as stories from "#/demo-data/entities/stories";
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
		const { getApiClient } = await import("./client");
		const first = getApiClient();
		const seed = favoriteStoriesOutputSchema.parse(
			await first.favorites.list(),
		);
		expect(seed).toHaveLength(3);
		await first.favorites.remove({ hnStoryId: seed[0].id });
		const second = getApiClient();
		expect(await second.favorites.list()).toHaveLength(2);
		await second.favorites.add(seed[0]);
		await second.favorites.add(seed[0]);
		expect(await first.favorites.list()).toHaveLength(3);
		await second.favorites.clear();
		expect(await first.favorites.list()).toEqual([]);
		await second.favorites.importLocal({ stories: [seed[0], seed[0]] });
		expect((await first.favorites.list()).map((story) => story.id)).toEqual([
			seed[0].id,
		]);
		expect(await (await createDemoApi()).favorites.list()).toHaveLength(3);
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
				await api.analytics.readingDays({ timeZone }),
			);
			expect(days.at(-1)).toMatchObject({
				date: new Intl.DateTimeFormat("en-CA", { timeZone }).format(now),
				stories: 6,
				papers: 4,
			});
			const views = storiesLastViewedOutputSchema.parse(
				await api.views.storiesLastViewed({
					hnStoryIds: stories.rows.map((story) => story.hnStoryId),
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

	it("serves the demo day's paper edition, authors, keywords and saved papers", async () => {
		const api = await createDemoApi();
		const edition = paperEditionOutputSchema.parse(
			await api.papers.edition({}),
		);
		expect(edition.papers).toHaveLength(dailyPapers.length);
		const withKeywords = dailyPapers.find(
			({ paper }) => paper.keywords.length > 0 && paper.authors.length > 0,
		)?.paper;
		if (!withKeywords) throw new Error("no demo paper has keywords");
		const served = edition.papers.find(
			(paper) => paper.arxivId === withKeywords.arxivId,
		);
		const [author] = withKeywords.authors;
		expect(served?.authors).toContain(author.name);
		const { keywordNormalized: keyword } = withKeywords.keywords[0];
		expect(served?.keywords).toContain(keyword);
		expect(
			edition.papers.some((paper) =>
				matchesFilters(paper, author.name, keyword),
			),
		).toBe(true);
		const first = paperFavoritesListOutputSchema.parse(
			await api.paperFavorites.list({ limit: 1 }),
		);
		const second = paperFavoritesListOutputSchema.parse(
			await api.paperFavorites.list({
				limit: 1,
				cursor: first.nextCursor ?? undefined,
			}),
		);
		expect(second.items[0].arxivId).not.toBe(first.items[0].arxivId);
		await expect(
			api.paperFavorites.add({ arxivId: "9999.99999" }),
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
		expect(Object.keys(await fetchFeatureFlags()).sort()).toEqual(
			[...featureFlagNames].sort(),
		);
	});
});
