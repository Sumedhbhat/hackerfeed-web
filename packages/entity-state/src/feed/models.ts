import { z } from "zod";

/** Which Hacker News list enters the feed. */
export const hackerNewsViewSchema = z.enum(["top", "new", "best"]);
export type HackerNewsView = z.infer<typeof hackerNewsViewSchema>;

/** How old a dated post may be and still show. */
export const feedWindowSchema = z.enum(["week", "month", "any"]);
export type FeedWindow = z.infer<typeof feedWindowSchema>;

export const DEFAULT_FEED_SETTINGS = {
	feedWindow: "month",
	feedSummaries: true,
	hackerNews: true,
	hackerNewsView: "top",
} as const satisfies {
	feedWindow: FeedWindow;
	feedSummaries: boolean;
	hackerNews: boolean;
	hackerNewsView: HackerNewsView;
};
