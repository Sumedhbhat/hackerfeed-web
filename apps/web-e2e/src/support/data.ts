import { dailyPapers } from "../../../web/src/demo-data/entities/daily-papers";
import {
	items as demoItems,
	feeds,
} from "../../../web/src/demo-data/hacker-news";

type Item = {
	id: number;
	type: string;
	title?: string;
	url?: string;
	kids?: number[];
};

const items = new Map((demoItems as Item[]).map((item) => [item.id, item]));
const topStories = feeds.top.map((id) => items.get(id) as Item);

export const threadStory = topStories.find((story) =>
	story.kids?.some((kid) => items.get(kid)?.kids?.length),
) as Item;

// An https link, because Chrome upgrades some http ones before the page opens.
export const articleStory = topStories.find(
	(story) =>
		story.url?.startsWith("https://") &&
		!/^(Ask|Show) HN:/.test(story.title ?? ""),
) as Item;

export const discussionStory = [...items.values()].find(
	(item) =>
		item.type === "story" &&
		(!item.url || /^(Ask|Show) HN:/.test(item.title ?? "")),
) as Item;

export const bestStories = feeds.best.map((id) => items.get(id) as Item);

export const showHnStories = topStories.filter((story) =>
	/^Show HN:/.test(story.title ?? ""),
);

export const firstPaper = dailyPapers[0];

export const newestStory = items.get(feeds.new[0]) as Item;
