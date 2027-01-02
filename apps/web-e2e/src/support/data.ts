import { dailyPapers } from "../../../web/src/demo-data/entities/daily-papers";
import { feeds, items, threads } from "../../../web/src/demo-data/hacker-news";

type Story = (typeof threads)[number]["story"];

const stories = new Map(threads.map(({ story }) => [story.id, story]));
const kids = new Map(items.map((item) => [item.id, item.kids]));
const feed = (name: string) =>
	feeds[name].map((id) => stories.get(id) as Story);
export const topStories = feed("top");

export const threadStory = topStories.find((story) =>
	story.kids.some((kid) => kids.get(kid)?.length),
) as Story;

// An https link, because Chrome upgrades some http ones before the page opens.
export const articleStory = topStories.find(
	(story) =>
		story.url?.startsWith("https://") &&
		!/^(Ask|Show) HN:/.test(story.title ?? ""),
) as Story;

export const discussionStory = [...stories.values()].find(
	(story) => !story.url || /^(Ask|Show) HN:/.test(story.title ?? ""),
) as Story;

export const bestStories = feed("best");

export const showHnStories = topStories.filter((story) =>
	/^Show HN:/.test(story.title ?? ""),
);

export const firstPaper = dailyPapers[0].paper;

export const newestStory = feed("new")[0];
