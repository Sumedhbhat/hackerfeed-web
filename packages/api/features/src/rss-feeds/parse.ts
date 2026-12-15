import { XMLParser } from "fast-xml-parser";

export const MAX_ITEMS_PER_FETCH = 50;
const MAX_TITLE_LENGTH = 300;
const MAX_SUMMARY_LENGTH = 400;

export type ParsedItem = {
	guid: string;
	title: string;
	url: string | null;
	summary: string | null;
	author: string | null;
	publishedAt: Date | null;
};

export type ParsedFeed = {
	title: string;
	siteUrl: string | null;
	description: string | null;
	items: ParsedItem[];
};

type Node = Record<string, unknown>;

const parser = new XMLParser({
	ignoreAttributes: false,
	attributeNamePrefix: "@_",
	textNodeName: "#text",
	parseTagValue: false,
	parseAttributeValue: false,
	trimValues: true,
	processEntities: true,
	htmlEntities: true,
});

const NAMED_ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	hellip: "…",
	mdash: "—",
	ndash: "–",
	rsquo: "’",
	lsquo: "‘",
	rdquo: "”",
	ldquo: "“",
};

function decodeEntities(value: string): string {
	return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
		if (entity[0] !== "#") return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
		const code =
			entity[1].toLowerCase() === "x"
				? Number.parseInt(entity.slice(2), 16)
				: Number.parseInt(entity.slice(1), 10);
		return Number.isFinite(code) && code > 0 && code <= 0x10ffff
			? String.fromCodePoint(code)
			: match;
	});
}

function plainText(html: string, maxLength: number): string {
	const text = decodeEntities(
		html
			.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
			.replace(/<[^>]*>/g, " "),
	)
		.replace(/\s+/g, " ")
		.trim();
	return text.length > maxLength
		? `${text.slice(0, maxLength - 1).trimEnd()}…`
		: text;
}

function asArray(value: unknown): unknown[] {
	if (value === undefined || value === null) return [];
	return Array.isArray(value) ? value : [value];
}

function isNode(value: unknown): value is Node {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textOf(value: unknown): string | null {
	const first = asArray(value)[0];
	if (typeof first === "string") return first;
	if (typeof first === "number") return String(first);
	if (isNode(first)) return textOf(first["#text"]);
	return null;
}

function cleanText(value: unknown, maxLength: number): string | null {
	const text = textOf(value);
	if (!text) return null;
	return plainText(text, maxLength) || null;
}

function httpUrl(value: string | null, base: string): string | null {
	if (!value) return null;
	try {
		const url = new URL(value.trim(), base);
		return url.protocol === "http:" || url.protocol === "https:"
			? url.href
			: null;
	} catch {
		return null;
	}
}

function parseDate(value: unknown): Date | null {
	const text = textOf(value);
	if (!text) return null;
	const time = Date.parse(text);
	return Number.isNaN(time) ? null : new Date(time);
}

function atomLink(value: unknown): string | null {
	const links = asArray(value).filter(isNode);
	const alternate =
		links.find((link) => (link["@_rel"] ?? "alternate") === "alternate") ??
		links[0];
	const href = alternate?.["@_href"];
	return typeof href === "string" ? href : textOf(value);
}

function rssLink(value: unknown): string | null {
	for (const link of asArray(value)) {
		if (typeof link === "string") return link;
		if (isNode(link) && typeof link["@_href"] === "string")
			if ((link["@_rel"] ?? "alternate") === "alternate") return link["@_href"];
	}
	return null;
}

function authorName(value: unknown): string | null {
	const first = asArray(value)[0];
	return isNode(first) && "name" in first
		? cleanText(first.name, MAX_TITLE_LENGTH)
		: cleanText(first, MAX_TITLE_LENGTH);
}

function toItem(
	entry: Node,
	base: string,
	fields: { link: string | null; summary: unknown; author: unknown },
): ParsedItem | null {
	const url = httpUrl(fields.link, base);
	const summary = cleanText(fields.summary, MAX_SUMMARY_LENGTH);
	const title =
		cleanText(entry.title, MAX_TITLE_LENGTH) ??
		(summary ? plainText(summary, 80) : null);
	if (!title) return null;
	const publishedAt = parseDate(
		entry.pubDate ?? entry.published ?? entry["dc:date"] ?? entry.updated,
	);
	const guid =
		textOf(entry.guid) ??
		textOf(entry.id) ??
		url ??
		`${title}|${publishedAt?.toISOString() ?? ""}`;
	return {
		guid: guid.slice(0, 2048),
		title,
		url,
		summary,
		author: authorName(fields.author),
		publishedAt,
	};
}

function rssItems(entries: unknown, base: string): ParsedItem[] {
	return asArray(entries)
		.filter(isNode)
		.map((entry) =>
			toItem(entry, base, {
				link: rssLink(entry.link) ?? httpUrl(textOf(entry.guid), base),
				summary: entry.description ?? entry["content:encoded"],
				author: entry["dc:creator"] ?? entry.author,
			}),
		)
		.filter((item) => item !== null);
}

function atomItems(entries: unknown, base: string): ParsedItem[] {
	return asArray(entries)
		.filter(isNode)
		.map((entry) =>
			toItem(entry, base, {
				link: atomLink(entry.link),
				summary: entry.summary ?? entry.content,
				author: entry.author,
			}),
		)
		.filter((item) => item !== null);
}

function finish(
	feedUrl: string,
	channel: Node,
	siteLink: string | null,
	items: ParsedItem[],
): ParsedFeed {
	const siteUrl = httpUrl(siteLink, feedUrl);
	return {
		title:
			cleanText(channel.title, MAX_TITLE_LENGTH) ??
			new URL(siteUrl ?? feedUrl).hostname,
		siteUrl,
		description: cleanText(
			channel.description ?? channel.subtitle,
			MAX_SUMMARY_LENGTH,
		),
		items: items.slice(0, MAX_ITEMS_PER_FETCH),
	};
}

/**
 * Reads an RSS 2.0, RSS 1.0 or Atom document; null when it is none of them.
 * Text comes back plain (tags dropped) and links only when they are http(s).
 */
export function parseFeed(xml: string, feedUrl: string): ParsedFeed | null {
	if (/<!ENTITY/i.test(xml)) return null;
	let document: Node;
	try {
		document = parser.parse(xml) as Node;
	} catch {
		return null;
	}

	const rss = document.rss;
	if (isNode(rss) && isNode(rss.channel)) {
		const channel = rss.channel;
		const base = rssLink(channel.link) ?? feedUrl;
		return finish(
			feedUrl,
			channel,
			rssLink(channel.link),
			rssItems(channel.item, httpUrl(base, feedUrl) ?? feedUrl),
		);
	}

	const atom = document.feed;
	if (isNode(atom)) {
		const siteLink = atomLink(atom.link);
		return finish(
			feedUrl,
			atom,
			siteLink,
			atomItems(atom.entry, httpUrl(siteLink, feedUrl) ?? feedUrl),
		);
	}

	const rdf = document["rdf:RDF"];
	if (isNode(rdf) && isNode(rdf.channel)) {
		return finish(
			feedUrl,
			rdf.channel,
			textOf(rdf.channel.link),
			rssItems(rdf.item, feedUrl),
		);
	}

	return null;
}
