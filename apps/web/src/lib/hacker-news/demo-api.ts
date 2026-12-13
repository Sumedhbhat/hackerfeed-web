import { feeds, items } from "#/demo-data/hacker-news";

/** How long each story or comment takes to arrive, like a slow network, so previews show loading states. */
export const DEMO_ITEM_LATENCY_MS = 800;

/**
 * In-memory stand-in for the Hacker News API, built only into preview builds
 * (VITE_DEMO_DATA=true). Answers the same paths with the dummy data in
 * src/demo-data/hacker-news.ts.
 */
export async function fetchDemoHackerNewsJson(path: string): Promise<unknown> {
	const feed = /^\/(\w+)stories\.json$/.exec(path)?.[1];
	if (feed) return feeds[feed] ?? null;

	const itemId = /^\/item\/(\d+)\.json$/.exec(path)?.[1];
	if (itemId) {
		await new Promise((resolve) => setTimeout(resolve, DEMO_ITEM_LATENCY_MS));
		return items.find((item) => item.id === Number(itemId)) ?? null;
	}

	// The deploy workflows grep builds for this marker.
	throw new Error(`hackerfeed-demo-data has no response for ${path}`);
}
