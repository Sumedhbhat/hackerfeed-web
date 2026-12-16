import { DEMO_SAMPLE_FEEDS } from "#/demo-data/rss-feeds";

/** Feeds the demo offers to add; production offers none. */
export const SAMPLE_FEEDS: ReadonlyArray<{ name: string; url: string }> =
	import.meta.env.VITE_DEMO_DATA === "true" ? DEMO_SAMPLE_FEEDS : [];
