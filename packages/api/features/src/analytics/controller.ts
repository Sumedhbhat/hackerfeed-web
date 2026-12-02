import { authed } from "@hackerfeed/api-auth";
import { createReadingActivityService } from "./service";

export const analyticsController = {
	readingDays: authed.analytics.readingDays.handler(({ context, input }) =>
		createReadingActivityService(context.database).listReadingDays(
			context.principal.appUserId,
			input.timeZone,
		),
	),
};
