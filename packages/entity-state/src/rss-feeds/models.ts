import { z } from "zod";

/** How many feeds one reader can follow. */
export const RSS_FEED_LIMIT = 50;

/** How many of each feed's newest items the reader sees. */
export const RSS_ITEMS_PER_FEED = 20;

export const rssFeedUrlSchema = z.url({ protocol: /^https?$/ }).max(2048);

export const rssFeedUrlInputSchema = z.object({ url: rssFeedUrlSchema });

export const rssFeedIdInputSchema = z.object({
	feedId: z.string().min(1).max(64),
});

export const rssFeedUpdateInputSchema = rssFeedIdInputSchema.extend({
	enabled: z.boolean(),
});

/** Why a feed couldn't be checked, added or refreshed. */
export const rssFeedProblemSchema = z.enum([
	"blocked_address",
	"unreachable",
	"http_error",
	"not_a_feed",
	"too_large",
	"already_added",
	"feed_limit",
]);

export const rssFeedSampleItemSchema = z.object({
	title: z.string(),
	url: z.string().nullable(),
	publishedAt: z.date().nullable(),
});

export const rssFeedPreviewSchema = z.object({
	url: z.string(),
	title: z.string(),
	siteUrl: z.string().nullable(),
	description: z.string().nullable(),
	itemCount: z.number().int().nonnegative(),
	latestItems: z.array(rssFeedSampleItemSchema),
});

export const rssFeedSchema = z.object({
	id: z.string(),
	url: z.string(),
	title: z.string(),
	siteUrl: z.string().nullable(),
	description: z.string().nullable(),
	itemCount: z.number().int().nonnegative(),
	lastFetchedAt: z.date(),
	lastProblem: rssFeedProblemSchema.nullable(),
	/** Off keeps the feed but leaves its posts out of Stories. */
	enabled: z.boolean(),
	createdAt: z.date(),
});

const failedCheckSchema = z.object({
	ok: z.literal(false),
	problem: rssFeedProblemSchema,
});

export const rssFeedCheckSchema = z.discriminatedUnion("ok", [
	z.object({ ok: z.literal(true), preview: rssFeedPreviewSchema }),
	failedCheckSchema,
]);

export const rssFeedAddedSchema = z.discriminatedUnion("ok", [
	z.object({ ok: z.literal(true), feed: rssFeedSchema }),
	failedCheckSchema,
]);

export const rssItemSchema = z.object({
	id: z.string(),
	feedId: z.string(),
	feedTitle: z.string(),
	title: z.string(),
	url: z.string().nullable(),
	summary: z.string().nullable(),
	author: z.string().nullable(),
	/** When the post was published, or first fetched if the feed gives no date. */
	postedAt: z.date(),
});

export type RssFeedProblem = z.infer<typeof rssFeedProblemSchema>;
export type RssFeedPreview = z.infer<typeof rssFeedPreviewSchema>;
export type RssFeed = z.infer<typeof rssFeedSchema>;
export type RssItem = z.infer<typeof rssItemSchema>;
