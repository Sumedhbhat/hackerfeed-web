import { nextHnItemId, unixAt } from "../defaults";

export type HnComment = {
	id: number;
	type: "comment";
	by: string;
	time: number;
	parent: number;
	text: string;
	kids?: number[];
};

export type CommentFields = Partial<Pick<HnComment, "by" | "time">> & {
	text: string;
	replies?: CommentFields[];
};

export const demoComment: Omit<HnComment, "id" | "parent"> = {
	type: "comment",
	by: "demo-reader",
	time: unixAt("09:00:00"),
	text: "A comment.",
};

/** The comment on `parent`, followed by its replies, depth first. */
export function createFrom(
	parent: number,
	{ replies = [], ...fields }: CommentFields,
): HnComment[] {
	const id = nextHnItemId();
	const threads = replies.map((reply) => createFrom(id, reply));
	const comment: HnComment = {
		...demoComment,
		...fields,
		id,
		parent,
		...(threads.length > 0 && { kids: threads.map(([reply]) => reply.id) }),
	};
	return [comment, ...threads.flat()];
}
