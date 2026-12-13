import { isoAt } from "./defaults";
import type { DemoComment, DemoStory, Thread } from "./hacker-news";

type ShowHn = { title: string; text: string; comments: string[] };

const POSTED_AT = Date.parse(isoAt("08:00:00")) / 1000;

function createShowHn(
	{ title, text, comments }: ShowHn,
	index: number,
): Thread {
	const id = 1_000 * (index + 1);
	const replies: DemoComment[] = comments.map((comment, n) => ({
		id: id + n + 1,
		type: "comment",
		by: `reader${n + 1}`,
		time: POSTED_AT + 600 * (n + 1),
		parent: id,
		text: comment,
	}));
	const story: DemoStory = {
		id,
		type: "story",
		by: "maker",
		time: POSTED_AT,
		score: 120,
		title: `Show HN: ${title}`,
		descendants: replies.length,
		kids: replies.map((reply) => reply.id),
		text,
	};
	return { story, comments: replies };
}

export const showHnThreads: Thread[] = [
	{
		title: "Tidepool – a tide chart that fits in a terminal",
		text: "I sail on weekends and got tired of opening a heavy app to check the tides. Tidepool prints the next 48 hours as a sparkline, from public harbour data.",
		comments: [
			"Love that it works over SSH. Any plans for a moon phase line?",
			"Which harbours does it cover outside the US?",
			"The sparkline is a clever use of very little space.",
		],
	},
	{
		title: "A recipe scaler that keeps the units sensible",
		text: "Scaling a recipe by 3 shouldn't give you 9 teaspoons. This converts to the unit a cook would actually use, and rounds to what you can measure.",
		comments: [
			"Finally. Every other scaler hands me 0.33 eggs.",
			"Does it handle grams to cups for flour, or is that too fuzzy?",
		],
	},
	{
		title: "Quietly – a reading timer that pauses when you look away",
		text: "It uses the webcam on-device to notice when you stop reading, so the timer only counts real reading time. Nothing leaves the browser.",
		comments: [
			"Neat idea. How does it cope with glasses and low light?",
			"I'd use this for focus sessions, not just reading.",
			"Good call keeping it all on-device.",
		],
	},
].map(createShowHn);
