import type {
	HackerNewsCommentRecord,
	HackerNewsStoryRecord,
} from "@hackerfeed/entity-state/hacker-news";
import { nextHnItemId, unixAt } from "../defaults";
import * as comments from "./hn-comments";

export type HnThread = {
	story: HackerNewsStoryRecord;
	comments: HackerNewsCommentRecord[];
};

export type Kind = "story" | "showHn" | "askHn";
type StoryTemplate = Omit<HackerNewsStoryRecord, "id" | "descendants" | "kids">;

const link: StoryTemplate = {
	type: "story",
	by: "demo-author",
	time: unixAt("08:00:00"),
	score: 100,
	title: "A story worth reading",
	url: "https://example.com/story",
	text: null,
};

export const demoStories: Record<Kind, StoryTemplate> = {
	story: link,
	showHn: {
		...link,
		title: "Show HN: A thing I made",
		url: null,
		text: "I built this over a few weekends.",
	},
	askHn: {
		...link,
		title: "Ask HN: How do you do this?",
		url: null,
		text: "I'd like to hear what has worked for you.",
	},
};

const TITLE_PREFIX: Record<Kind, string> = {
	story: "",
	showHn: "Show HN: ",
	askHn: "Ask HN: ",
};

export type StoryFields = Partial<
	Pick<HackerNewsStoryRecord, "by" | "time" | "score" | "url" | "text">
> & {
	kind?: Kind;
	title?: string;
	comments?: comments.CommentFields[];
};

export function createFrom({
	kind = "story",
	title,
	comments: commentFields = [],
	...fields
}: StoryFields): HnThread {
	const id = nextHnItemId();
	const threads = commentFields.map((fields) =>
		comments.createFrom(id, fields),
	);
	const story: HackerNewsStoryRecord = {
		...demoStories[kind],
		...fields,
		...(title && { title: `${TITLE_PREFIX[kind]}${title}` }),
		id,
		descendants: threads.flat().length,
		kids: threads.map(([comment]) => comment.id),
	};
	return { story, comments: threads.flat() };
}
