import { authed } from "@hackerfeed/api-auth";
import { createViewActivityService } from "./service";

export const viewsController = {
	story: authed.views.story.handler(({ context, input }) =>
		createViewActivityService(context.database).recordStoryView(
			context.principal.appUserId,
			input.story,
			input.action,
		),
	),
	storiesLastViewed: authed.views.storiesLastViewed.handler(
		({ context, input }) =>
			createViewActivityService(context.database).listStoriesLastViewed(
				context.principal.appUserId,
				input.hnStoryIds,
			),
	),
	paper: authed.views.paper.handler(({ context, input }) =>
		createViewActivityService(context.database).recordPaperView(
			context.principal.appUserId,
			input.arxivId,
			input.action,
		),
	),
};
