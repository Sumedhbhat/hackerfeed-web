import {
	buildChatUrl,
	type ChatProviderId,
} from "@hackerfeed/entity-state/chat-providers";
import type {
	RssFeedProblem,
	RssItem,
} from "@hackerfeed/entity-state/rss-feeds";
import { formatStoryAge } from "#/lib/hacker-news/display";

export const RSS_PROBLEM_MESSAGES: Record<RssFeedProblem, string> = {
	blocked_address:
		"That address isn't allowed. Use a public http or https address without a port.",
	unreachable: "Couldn't reach that site. Check the address and try again.",
	http_error: "The site answered with an error instead of a feed.",
	not_a_feed:
		"That page isn't an RSS or Atom feed. Look for a link to its feed.",
	too_large: "That feed is larger than 2 MB, so it can't be read.",
	already_added: "You already follow this feed.",
	feed_limit:
		"You follow the maximum number of feeds. Remove one to add another.",
};

export function formatDateAge(date: Date | null): string | null {
	return date ? formatStoryAge(Math.floor(date.getTime() / 1000)) : null;
}

export function getHostname(url: string | null): string | null {
	if (!url) return null;
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return null;
	}
}

export function buildRssItemChatUrl(
	item: RssItem,
	provider: ChatProviderId,
): string {
	const prompt = [
		"I want to discuss this article and understand it completely.",
		`Title: ${item.title}`,
		`Source: ${item.feedTitle}`,
		item.url ? `Article URL: ${item.url}` : null,
		"",
		"Please help me understand the core ideas, why they matter, and where they're useful.",
		"I will be asking you a series of questions about this article and want them answered.",
	].filter((line) => line !== null);

	return buildChatUrl(provider, prompt.join("\n"));
}
