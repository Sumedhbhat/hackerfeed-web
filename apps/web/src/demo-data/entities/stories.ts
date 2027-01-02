import type { stories } from "@hackerfeed/entity-state/tables";
import { postedTime, threads } from "../hacker-news";
import type { HnThread } from "./hn-stories";

export type Story = typeof stories.$inferSelect;

/** Mirrors the API's `toStoryValues`. */
export const createFrom = (
	{ story }: HnThread,
	fields: Partial<Story> = {},
): Story => ({
	id: `demo-story-${story.id}`,
	hnStoryId: story.id,
	title: story.title,
	url: story.url,
	text: story.text,
	score: story.score,
	hnPostedAt: new Date(postedTime(story.id) * 1000).toISOString(),
	authorUsername: story.by,
	commentCount: story.descendants,
	commentIds: JSON.stringify(story.kids),
	...fields,
});

export const rows: Story[] = threads
	.slice(0, 6)
	.map((thread) => createFrom(thread));
