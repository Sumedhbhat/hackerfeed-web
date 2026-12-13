import type { HackerNewsCommentRecord } from "@hackerfeed/entity-state/hacker-news";
import { nextHnItemId, unixAt } from "../defaults";

export type CommentFields = Partial<
	Pick<HackerNewsCommentRecord, "by" | "time">
> & {
	text: string;
	replies?: CommentFields[];
};

export const demoComment: Omit<
	HackerNewsCommentRecord,
	"id" | "parent" | "kids"
> = {
	type: "comment",
	by: "demo-reader",
	time: unixAt("09:00:00"),
	text: "A comment.",
	deleted: false,
	dead: false,
};

/** The comment on `parent`, followed by its replies, depth first. */
export function createFrom(
	parent: number,
	{ replies = [], ...fields }: CommentFields,
): HackerNewsCommentRecord[] {
	const id = nextHnItemId();
	const threads = replies.map((reply) => createFrom(id, reply));
	const comment: HackerNewsCommentRecord = {
		...demoComment,
		...fields,
		id,
		parent,
		kids: threads.map(([reply]) => reply.id),
	};
	return [comment, ...threads.flat()];
}
