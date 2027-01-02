import { authed } from "@hackerfeed/api-auth";
import { ORPCError } from "@orpc/server";
import { createInterestAlertService, interestAlertsEnabled } from "./service";

const gated = authed.use(({ context, next }) => {
	if (!interestAlertsEnabled(context.principal.workosUserId)) {
		throw new ORPCError("NOT_FOUND");
	}
	return next();
});

const service = (context: {
	database: Parameters<typeof createInterestAlertService>[0];
}) => createInterestAlertService(context.database);

export const interestAlertsController = {
	overview: gated.interestAlerts.overview.handler(({ context }) =>
		service(context).overview(context.principal.appUserId),
	),
	updateSettings: gated.interestAlerts.updateSettings.handler(
		({ context, input }) =>
			service(context).updateSettings(context.principal.appUserId, input),
	),
	saveTopic: gated.interestAlerts.saveTopic.handler(({ context, input }) =>
		service(context).saveTopic(
			context.principal.appUserId,
			input.label,
			input.status,
		),
	),
	removeTopic: gated.interestAlerts.removeTopic.handler(({ context, input }) =>
		service(context).removeTopic(context.principal.appUserId, input.id),
	),
	opened: gated.interestAlerts.opened.handler(({ context, input }) =>
		service(context).markOpened(context.principal.appUserId, input.id),
	),
	feedback: gated.interestAlerts.feedback.handler(({ context, input }) =>
		service(context).feedback(
			context.principal.appUserId,
			input.id,
			input.feedback,
		),
	),
};
