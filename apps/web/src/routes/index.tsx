import { logger } from "@hackerfeed/runtime/logger";
import type { QueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FeedPage } from "#/components/pages/FeedPage";
import {
	feedStoryIdsQueryOptions,
	HackerNewsFeedKey,
	PAGE_SIZE,
	storyQueryOptions,
} from "#/lib/hacker-news/queries";
import { titleHead } from "#/lib/page-title";

export const Route = createFileRoute("/")({
	head: () => titleHead("Stories"),
	component: FeedPage,
	loader: ({ context }) => {
		const loaded = loadFirstStories(context.queryClient);
		if (import.meta.env.SSR) return loaded;
		// The browser shows the feed's skeleton, and its retry if this fails.
		loaded.catch(() => undefined);
	},
});

async function loadFirstStories(queryClient: QueryClient) {
	try {
		const ids = await queryClient.ensureQueryData(
			feedStoryIdsQueryOptions(HackerNewsFeedKey.Top),
		);
		await Promise.all(
			ids
				.slice(0, PAGE_SIZE)
				.map((id) => queryClient.ensureQueryData(storyQueryOptions(id))),
		);
	} catch (err) {
		logger.warn("Feed loader failed", {
			feed: HackerNewsFeedKey.Top,
			error: err,
		});
		throw err;
	}
}
