import { authed } from "@hackerfeed/api-auth";
import { createRssFeedService } from "./service";

export const rssFeedsController = {
	list: authed.rssFeeds.list.handler(({ context }) =>
		createRssFeedService(context.database).listFeeds(
			context.principal.appUserId,
		),
	),
	verify: authed.rssFeeds.verify.handler(({ context, input }) =>
		createRssFeedService(context.database, context.fetch).verify(input.url),
	),
	add: authed.rssFeeds.add.handler(({ context, input }) =>
		createRssFeedService(context.database, context.fetch).add(
			context.principal.appUserId,
			input.url,
		),
	),
	update: authed.rssFeeds.update.handler(({ context, input }) =>
		createRssFeedService(context.database).setEnabled(
			context.principal.appUserId,
			input.feedId,
			input.enabled,
		),
	),
	refresh: authed.rssFeeds.refresh.handler(({ context, input }) =>
		createRssFeedService(context.database, context.fetch).refresh(
			context.principal.appUserId,
			input.feedId,
		),
	),
	remove: authed.rssFeeds.remove.handler(({ context, input }) =>
		createRssFeedService(context.database).removeFeed(
			context.principal.appUserId,
			input.feedId,
		),
	),
	items: authed.rssFeeds.items.handler(({ context }) =>
		createRssFeedService(context.database).listItems(
			context.principal.appUserId,
		),
	),
};
