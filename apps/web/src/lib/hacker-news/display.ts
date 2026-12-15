import {
	buildChatUrl,
	type ChatProviderId,
} from "@hackerfeed/entity-state/chat-providers";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";

const RELATIVE_TIME_FORMATTER = new Intl.RelativeTimeFormat("en", {
	numeric: "auto",
});

export function getDiscussionUrl(storyId: number): string {
	return `https://news.ycombinator.com/item?id=${storyId}`;
}

export function buildStoryChatUrl(
	story: HackerNewsStoryRecord,
	provider: ChatProviderId,
): string {
	const prompt = [
		"I want to discuss this article and understand it completely.",
		`Title: ${getStoryTitle(story)}`,
		story.url ? `Article URL: ${story.url}` : null,
		`Hacker News discussion: ${getDiscussionUrl(story.id)}`,
		"",
		"Please help me understand the core ideas, why they matter, and where they're useful.",
		"I will be asking you a series of questions about this article and want them answered.",
	].filter((line) => line !== null);

	return buildChatUrl(provider, prompt.join("\n"));
}

export function stripHtml(input: string | null): string {
	if (!input) {
		return "";
	}

	return input
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function formatStoryAge(unixTime: number | null): string {
	if (!unixTime) {
		return "Fresh";
	}

	const elapsedSeconds = unixTime - Math.floor(Date.now() / 1000);

	if (Math.abs(elapsedSeconds) < 60) {
		return "Just now";
	}

	const minutes = Math.round(elapsedSeconds / 60);
	if (Math.abs(minutes) < 60) {
		return RELATIVE_TIME_FORMATTER.format(minutes, "minute");
	}

	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24) {
		return RELATIVE_TIME_FORMATTER.format(hours, "hour");
	}

	const days = Math.round(hours / 24);
	return RELATIVE_TIME_FORMATTER.format(days, "day");
}

export function getStoryDomain(url: string | null): string {
	if (!url) {
		return "news.ycombinator.com";
	}

	try {
		return (
			new URL(url).hostname.replace(/^www\./, "") || "news.ycombinator.com"
		);
	} catch {
		return "news.ycombinator.com";
	}
}

export function getStoryTitle(story: HackerNewsStoryRecord): string {
	return story.title?.trim() || "Untitled Hacker News story";
}

const POST_KIND = /^(Show HN|Ask HN|Tell HN|Launch HN):\s*(.+)$/;

export function splitPostKind(title: string): { kind?: string; text: string } {
	const match = POST_KIND.exec(title);
	return match?.[1] && match[2]
		? { kind: match[1], text: match[2] }
		: { text: title };
}

/** Ask HN and Show HN open the discussion view even with a link: the post text and replies are the content. */
export function isDiscussionPost(story: {
	title?: string | null;
	url?: string | null;
}): boolean {
	const { kind } = splitPostKind(story.title ?? "");
	return !story.url || kind === "Ask HN" || kind === "Show HN";
}

/** "3h", "2d": the age in one short word, for tight spaces. */
export function formatShortAge(unixTime: number | null): string {
	if (!unixTime) return "now";
	const minutes = Math.max(0, Math.floor((Date.now() / 1000 - unixTime) / 60));
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h`;
	return `${Math.floor(hours / 24)}d`;
}
