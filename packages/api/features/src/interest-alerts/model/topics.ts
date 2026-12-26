import { type StoryText, storySite, titleTerms } from "./features";

export type TopicKind = "term" | "site";

export type ParsedTopic = { kind: TopicKind; normalized: string };

const sitePattern = /^(?:site:)?((?:[a-z0-9-]+\.)+[a-z]{2,})$/i;

/** `site:lwn.net` or `lwn.net` follows a site; anything else follows words in titles. */
export function parseTopic(label: string): ParsedTopic | null {
	const site = sitePattern.exec(label.trim().replace(/^https?:\/\//i, ""));
	if (site?.[1]) {
		return {
			kind: "site",
			normalized: site[1].toLowerCase().replace(/^www\./, ""),
		};
	}
	const terms = titleTerms(label);
	return terms.length ? { kind: "term", normalized: terms.join(" ") } : null;
}

/** A topic suggested from a story feature, in the form `parseTopic` reads back. */
export function featureTopic(feature: string): ParsedTopic | null {
	if (feature.startsWith("kind:")) return null;
	if (feature.startsWith("site:")) {
		return { kind: "site", normalized: feature.slice("site:".length) };
	}
	return { kind: "term", normalized: feature };
}

function sameTerm(left: string, right: string): boolean {
	return left === right || left === `${right}s` || right === `${left}s`;
}

export function matchesTopic(story: StoryText, topic: ParsedTopic): boolean {
	if (topic.kind === "site") {
		const site = storySite(story.url);
		return (
			site !== null &&
			(site === topic.normalized || site.endsWith(`.${topic.normalized}`))
		);
	}
	const wanted = topic.normalized.split(" ");
	const terms = titleTerms(story.title ?? "");
	for (let start = 0; start + wanted.length <= terms.length; start++) {
		if (
			wanted.every((term, offset) =>
				sameTerm(terms[start + offset] ?? "", term),
			)
		) {
			return true;
		}
	}
	return false;
}
