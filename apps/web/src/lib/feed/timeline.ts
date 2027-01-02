import type { FeedWindow, HackerNewsView } from "@hackerfeed/entity-state/feed";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { RssItem } from "@hackerfeed/entity-state/rss-feeds";

/** `undefined` while it loads, `null` when Hacker News has no such story to show. */
type StorySlot = {
	id: number;
	story: HackerNewsStoryRecord | null | undefined;
};

export type FeedRow =
	| { source: "hackerNews"; key: string; story: HackerNewsStoryRecord }
	| { source: "rss"; key: string; item: RssItem }
	| { source: "pending"; key: string };

const DAY_MS = 86_400_000;
const WINDOW_DAYS: Record<FeedWindow, number> = {
	week: 7,
	month: 30,
	any: Number.POSITIVE_INFINITY,
};

/** How far down each ranking stories are taken from. Sorted by time, the whole Top list would read like New. */
const RANKS_IN_FEED: Record<HackerNewsView, number> = {
	top: 60,
	best: 100,
	new: 500,
};

/** Hacker News numbers its items in posting order, so ids sort by time before any story is loaded. */
export function newestStoryIds(view: HackerNewsView, rankedIds: number[]) {
	return rankedIds.slice(0, RANKS_IN_FEED[view]).sort((a, b) => b - a);
}

export function postsWithin(
	items: RssItem[],
	window: FeedWindow,
	now = Date.now(),
) {
	const oldest = now - WINDOW_DAYS[window] * DAY_MS;
	return items.filter((item) => item.postedAt.getTime() >= oldest);
}

const postedTime = (story: HackerNewsStoryRecord) =>
	story.time === null ? Number.POSITIVE_INFINITY : story.time * 1000;

/**
 * Merges stories and posts, each newest first, into the feed's first `limit`
 * rows. Everything past a story still loading is pending, because its time
 * decides what comes next. A higher limit only ever adds rows at the end.
 */
export function newestFirst(
	slots: StorySlot[],
	posts: RssItem[],
	{ limit, moreStories }: { limit: number; moreStories: boolean },
): { rows: FeedRow[]; remaining: number } {
	const rows: FeedRow[] = [];
	let slot = 0;
	let post = 0;

	while (rows.length < limit) {
		const next = slots[slot];
		if (next?.story === null) {
			slot++;
			continue;
		}
		if (next && !next.story) {
			const unplaced = slots.length - slot + (posts.length - post);
			const places = Math.min(limit - rows.length, unplaced);
			for (let index = 0; index < places; index++)
				rows.push({ source: "pending", key: `pending-${rows.length}` });
			break;
		}
		const item = posts[post];
		if (next?.story && (!item || postedTime(next.story) >= +item.postedAt)) {
			rows.push({
				source: "hackerNews",
				key: `hn-${next.id}`,
				story: next.story,
			});
			slot++;
		} else if (item && (next || !moreStories)) {
			rows.push({ source: "rss", key: `rss-${item.id}`, item });
			post++;
		} else break;
	}

	return { rows, remaining: slots.length - slot + (posts.length - post) };
}
