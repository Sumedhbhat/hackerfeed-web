export const activityActions = [
	"story.read",
	"story.discussion_opened",
	"story.chat_opened",
	"story.favorited",
	"story.unfavorited",
	"paper.read",
	"paper.chat_opened",
	"paper.favorited",
	"paper.unfavorited",
] as const;

export type ActivityAction = (typeof activityActions)[number];

export const storyViewedActions = [
	"story.read",
	"story.discussion_opened",
] as const satisfies ActivityAction[];
