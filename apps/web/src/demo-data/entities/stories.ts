import type { stories } from "@hackerfeed/entity-state/tables";
import { threads } from "../hacker-news";
import type { HnThread } from "./hn-stories";

export type Story = typeof stories.$inferSelect;

/** The stored copy of a Hacker News story, as the app saves it on favorite. */
export const createFrom = (
	{ story }: HnThread,
	fields: Partial<Story> = {},
): Story => ({
	id: `demo-story-${story.id}`,
	hnStoryId: story.id,
	title: story.title,
	url: story.url ?? null,
	text: story.text ?? null,
	score: story.score,
	hnPostedAt: new Date(story.time * 1000).toISOString(),
	authorUsername: story.by,
	commentCount: story.descendants,
	commentIds: JSON.stringify(story.kids ?? []),
	...fields,
});

export const rows: Story[] = threads
	.slice(0, 6)
	.map((thread) => createFrom(thread));
