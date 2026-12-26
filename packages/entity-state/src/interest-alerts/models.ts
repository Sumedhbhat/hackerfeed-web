import { z } from "zod";

export const alertSensitivities = ["focused", "balanced", "broad"] as const;
export const topicKinds = ["term", "site"] as const;
export const topicStatuses = ["followed", "muted"] as const;
export const alertFeedbackValues = ["useful", "not_interested"] as const;

export type AlertSensitivity = (typeof alertSensitivities)[number];

/** The Hacker News points a story about a followed topic needs before it alerts. */
export const SENSITIVITY_MIN_POINTS: Record<AlertSensitivity, number> = {
	focused: 300,
	balanced: 150,
	broad: 50,
};

export const alertSensitivitySchema = z.enum(alertSensitivities);
export const topicKindSchema = z.enum(topicKinds);
export const topicStatusSchema = z.enum(topicStatuses);
export const alertFeedbackSchema = z.enum(alertFeedbackValues);
export type AlertFeedback = z.infer<typeof alertFeedbackSchema>;

export const alertSettingsSchema = z.object({
	enabled: z.boolean(),
	sensitivity: alertSensitivitySchema,
	dailyLimit: z.number().int().min(1).max(10),
	lastCheckedAt: z.date().nullable(),
});
export type AlertSettings = z.infer<typeof alertSettingsSchema>;

export const updateAlertSettingsInputSchema = alertSettingsSchema
	.omit({ lastCheckedAt: true })
	.partial()
	.strict();
export type UpdateAlertSettingsInput = z.infer<
	typeof updateAlertSettingsInputSchema
>;

export const interestTopicSchema = z.object({
	id: z.string(),
	label: z.string(),
	kind: topicKindSchema,
	status: topicStatusSchema,
	alertsSent: z.number().int().nonnegative(),
	alertsOpened: z.number().int().nonnegative(),
});
export type InterestTopic = z.infer<typeof interestTopicSchema>;

/** A topic the reader reads more often than Hacker News readers' base rate. */
export const topicSuggestionSchema = z.object({
	label: z.string(),
	kind: topicKindSchema,
	seen: z.number().int().nonnegative(),
	read: z.number().int().nonnegative(),
	lift: z.number().nonnegative(),
});
export type TopicSuggestion = z.infer<typeof topicSuggestionSchema>;

export const interestOverviewSchema = z.object({
	settings: alertSettingsSchema,
	topics: z.array(interestTopicSchema),
	suggestions: z.array(topicSuggestionSchema),
});
export type InterestOverview = z.infer<typeof interestOverviewSchema>;

export const topicLabelSchema = z.string().trim().min(1).max(60);

export const saveTopicInputSchema = z
	.object({ label: topicLabelSchema, status: topicStatusSchema })
	.strict();

export const topicIdInputSchema = z.object({ id: z.uuid() }).strict();

/** The story an alert was about, as it was when the alert was sent; shown in the reader's notifications. */
export const alertedStorySchema = z.object({
	alertId: z.string(),
	hnStoryId: z.number().int().positive(),
	title: z.string(),
	url: z.string().nullable(),
	points: z.number().int(),
	commentCount: z.number().int(),
	postedAt: z.iso.datetime(),
	topic: z.string(),
	openedAt: z.iso.datetime().nullable(),
	feedback: alertFeedbackSchema.nullable(),
});
export type AlertedStory = z.infer<typeof alertedStorySchema>;

export const alertIdInputSchema = z.object({ id: z.uuid() }).strict();

export const alertFeedbackInputSchema = z
	.object({ id: z.uuid(), feedback: alertFeedbackSchema.nullable() })
	.strict();
