import { DEFAULT_FEED_SETTINGS } from "@hackerfeed/entity-state/feed";
import type { Settings } from "@hackerfeed/entity-state/settings";
import { logger } from "@hackerfeed/runtime/logger";
import type { QueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FeedPage } from "#/components/pages/FeedPage";
import {
	feedStoryIdsQueryOptions,
	PAGE_SIZE,
	storyQueryOptions,
} from "#/lib/hacker-news/queries";
import { titleHead } from "#/lib/page-title";

async function prefetchHackerNews(queryClient: QueryClient) {
	const [settings = DEFAULT_FEED_SETTINGS] = queryClient
		.getQueriesData<Settings>({ queryKey: ["settings"] })
		.flatMap(([, data]) => data ?? []);
	if (!settings.hackerNews) return;
	try {
		const ids = await queryClient.ensureQueryData(
			feedStoryIdsQueryOptions(settings.hackerNewsView),
		);
		await Promise.all(
			ids
				.slice(0, PAGE_SIZE)
				.map((id) => queryClient.ensureQueryData(storyQueryOptions(id))),
		);
	} catch (error) {
		logger.warn("Feed loader failed", { view: settings.hackerNewsView, error });
	}
}

export const Route = createFileRoute("/")({
	head: () => titleHead("Stories"),
	component: FeedPage,
	loader: async ({ context }) => {
		const prefetch = prefetchHackerNews(context.queryClient);
		if (typeof window === "undefined") await prefetch;
	},
});
