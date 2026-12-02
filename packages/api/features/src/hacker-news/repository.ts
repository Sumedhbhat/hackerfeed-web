import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { stories } from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";

type StoryRow = typeof stories.$inferSelect;

export type StoryRecord = {
	id: string;
	hnStoryId: number;
	title: string | null;
	url: string | null;
	text: string | null;
	score: number;
	hnPostedAt: Date | null;
	authorUsername: string | null;
	commentCount: number;
	commentIds: number[];
};

function toStoryValues(story: HackerNewsStoryRecord) {
	return {
		hnStoryId: story.id,
		title: story.title,
		url: story.url,
		text: story.text,
		score: story.score,
		hnPostedAt: story.time ? new Date(story.time * 1000).toISOString() : null,
		authorUsername: story.by,
		commentCount: story.descendants,
		commentIds: JSON.stringify(story.kids ?? []),
	};
}

function parseCommentIds(value: string | null): number[] {
	if (!value) return [];

	try {
		const parsed = JSON.parse(value);
		return Array.isArray(parsed)
			? parsed.filter((id): id is number => typeof id === "number")
			: [];
	} catch {
		return [];
	}
}

export function toStoryRecord(row: StoryRow): StoryRecord {
	return {
		...row,
		hnPostedAt: row.hnPostedAt ? new Date(row.hnPostedAt) : null,
		commentIds: parseCommentIds(row.commentIds),
	};
}

/**
 * Stores Hacker News' latest copy of a story, unexecuted so a caller can put
 * it in the same `database.batch` as the write that needs the story.
 */
export function upsertStory(
	database: DatabaseContext,
	story: HackerNewsStoryRecord,
) {
	const values = toStoryValues(story);
	return database
		.insert(stories)
		.values(values)
		.onConflictDoUpdate({ target: stories.hnStoryId, set: values });
}

/** The only writer of `stories`; other domains read it in their own queries. */
export function createStoryRepository(database: DatabaseContext) {
	return {
		async upsert(story: HackerNewsStoryRecord) {
			const [row] = await upsertStory(database, story).returning().all();
			if (!row) {
				throw new Error("D1 story upsert failed");
			}

			return toStoryRecord(row);
		},

		async createIfMissing(story: HackerNewsStoryRecord) {
			await database
				.insert(stories)
				.values(toStoryValues(story))
				.onConflictDoNothing({ target: stories.hnStoryId })
				.run();

			const [row] = await database
				.select()
				.from(stories)
				.where(eq(stories.hnStoryId, story.id))
				.limit(1)
				.all();
			if (!row) {
				throw new Error("D1 story insert failed");
			}

			return toStoryRecord(row);
		},
	};
}
