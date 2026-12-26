import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	alertFeedbackInputSchema,
	alertIdInputSchema,
	alertSettingsSchema,
	interestOverviewSchema,
	interestTopicSchema,
	saveTopicInputSchema,
	topicIdInputSchema,
	updateAlertSettingsInputSchema,
} from "./models";

export const interestAlertsContract = {
	overview: oc.output(interestOverviewSchema),
	updateSettings: oc
		.input(updateAlertSettingsInputSchema)
		.output(alertSettingsSchema),
	saveTopic: oc.input(saveTopicInputSchema).output(interestTopicSchema),
	removeTopic: oc.input(topicIdInputSchema).output(z.void()),
	opened: oc.input(alertIdInputSchema).output(z.void()),
	feedback: oc.input(alertFeedbackInputSchema).output(z.void()),
};
