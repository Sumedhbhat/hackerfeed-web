import { bestStories as best } from "./hn-best-stories";
import { newStories as latest } from "./hn-new-stories";
import type { HnThread } from "./hn-thread";
import { topStoriesFirst } from "./hn-top-stories-first";
import { topStoriesSecond } from "./hn-top-stories-second";

export type { HnThread };

// Item ids come from one counter, so the lists are built in this order.
export const topStories: HnThread[] = [
	...topStoriesFirst(),
	...topStoriesSecond(),
];
export const newStories: HnThread[] = latest();
export const bestStories: HnThread[] = best();
