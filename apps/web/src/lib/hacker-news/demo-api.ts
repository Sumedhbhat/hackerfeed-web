import { feeds, items } from "#/demo-data/hacker-news";

/** So previews show loading states. */
export const DEMO_ITEM_LATENCY_MS = 800;

const MINUTES_BETWEEN_ITEMS = 8;

/** The higher an item's id, the later it was posted, ending a few minutes ago. */
function postedTime(id: number) {
	const newest = items.reduce((latest, item) => Math.max(latest, item.id), 0);
	const minutesAgo = (newest - id + 1) * MINUTES_BETWEEN_ITEMS;
	return Math.floor(Date.now() / 1000) - minutesAgo * 60;
}

export async function fetchDemoHackerNewsJson(path: string): Promise<unknown> {
	const feed = /^\/(\w+)stories\.json$/.exec(path)?.[1];
	if (feed) return feeds[feed] ?? null;

	const itemId = /^\/item\/(\d+)\.json$/.exec(path)?.[1];
	if (itemId) {
		await new Promise((resolve) => setTimeout(resolve, DEMO_ITEM_LATENCY_MS));
		const item = items.find(({ id }) => id === Number(itemId));
		return item ? { ...item, time: postedTime(item.id) } : null;
	}

	// The deploy workflows grep builds for this marker.
	throw new Error(`hackerfeed-demo-data has no response for ${path}`);
}
