import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { SqlClient } from "effect/sql/SqlClient";

const toStoryValues = (story: HackerNewsStoryRecord) => ({
	hnStoryId: story.id,
	title: story.title,
	url: story.url,
	text: story.text,
	score: story.score,
	hnPostedAt: story.time ? new Date(story.time * 1000).toISOString() : null,
	authorUsername: story.by,
	commentCount: story.descendants,
	commentIds: JSON.stringify(story.kids ?? []),
});

/**
 * Stores Hacker News' latest copy of a story. With {@link insertMissingStory},
 * the only writer of `stories`; run it in the same `sql.batch` as the write
 * that needs the story.
 */
export function upsertStory(sql: SqlClient, story: HackerNewsStoryRecord) {
	const values = toStoryValues(story);
	return sql`
		INSERT INTO stories ${sql.insert({ id: crypto.randomUUID(), ...values })}
		ON CONFLICT (hnStoryId) DO UPDATE SET ${sql.update(values)}`;
}

/** Stores a story unless there is already a copy, which may be fresher. */
export const insertMissingStory = (
	sql: SqlClient,
	story: HackerNewsStoryRecord,
) => sql`
	INSERT INTO stories ${sql.insert({ id: crypto.randomUUID(), ...toStoryValues(story) })}
	ON CONFLICT (hnStoryId) DO NOTHING`;
