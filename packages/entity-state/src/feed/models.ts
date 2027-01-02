import { z } from "zod";

export const hackerNewsViews = ["top", "new", "best"] as const;

/** Which Hacker News list enters the feed. */
export const hackerNewsViewSchema = z.enum(hackerNewsViews);
export type HackerNewsView = z.infer<typeof hackerNewsViewSchema>;

export const feedWindows = ["week", "month", "any"] as const;

/** How old a dated post may be and still show. */
export const feedWindowSchema = z.enum(feedWindows);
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
