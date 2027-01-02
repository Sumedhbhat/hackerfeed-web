import { dailyPapers } from "../../../web/src/demo-data/entities/daily-papers";
import { feeds, items, threads } from "../../../web/src/demo-data/hacker-news";

type Story = (typeof threads)[number]["story"];

const stories = new Map(threads.map(({ story }) => [story.id, story]));
const kids = new Map(items.map((item) => [item.id, item.kids]));
const feed = (name: string) =>
	feeds[name].map((id) => stories.get(id) as Story);
/** The feed shows a ranking newest first; ids count up in posting order. */
const newestFirst = (name: string) => feed(name).sort((a, b) => b.id - a.id);
const topStories = newestFirst("top");

export const threadStory = topStories.find((story) =>
	story.kids.some((kid) => kids.get(kid)?.length),
) as Story;

// An https link, because Chrome upgrades some http ones before the page opens.
export const articleStory = topStories.find(
	(story) =>
		story.url?.startsWith("https://") &&
		!/^(Ask|Show) HN:/.test(story.title ?? ""),
) as Story;

export const discussionStory = topStories.find(
	(story) => !story.url || /^(Ask|Show) HN:/.test(story.title ?? ""),
) as Story;

export const bestStories = newestFirst("best");

export const showHnStories = topStories.filter((story) =>
	/^Show HN:/.test(story.title ?? ""),
);

export const firstPaper = dailyPapers[0].paper;

export const newestStory = newestFirst("new")[0];

/** The demo reader has read the first stories declared (entities/stories.ts) and no others. */
export const readStory = threads[0].story;
export const unreadStory = topStories.find(
	(story) =>
		story !== articleStory && !/^(Ask|Show) HN:/.test(story.title ?? ""),
) as Story;
