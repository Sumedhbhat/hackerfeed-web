import { XMLParser, XMLValidator } from "fast-xml-parser";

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
	transformTagName: (name) =>
		name.startsWith("atom:") ? name.slice("atom:".length) : name,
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

/** Drops tags, and script and style contents, in one pass. */
/** Where `</name` followed by whitespace or `>` starts, matching the name in any case. */
function closingTag(html: string, name: string, from: number): number {
	let end = html.indexOf("</", from);
	while (end !== -1) {
		const after = end + 2 + name.length;
		if (
			html.slice(end + 2, after).toLowerCase() === name &&
			/[\s>]/.test(html[after] ?? "")
		)
			return end;
		end = html.indexOf("</", end + 2);
	}
	return -1;
}

function stripTags(html: string): string {
	const parts: string[] = [];
	let index = 0;
	while (index < html.length) {
		const open = html.indexOf("<", index);
		if (open === -1) {
			parts.push(html.slice(index));
			break;
		}
		parts.push(html.slice(index, open), " ");
		const close = html.indexOf(">", open);
		if (close === -1) break;
		const name = /^<(script|style)[\s>/]/i
			.exec(html.slice(open, open + 8))?.[1]
			?.toLowerCase();
		if (name) {
			const end = closingTag(html, name, close);
			if (end === -1) break;
			index = html.indexOf(">", end) + 1 || html.length;
		} else {
			index = close + 1;
		}
	}
	return parts.join("");
}

function plainText(html: string, maxLength: number): string {
	const text = decodeEntities(stripTags(html)).replace(/\s+/g, " ").trim();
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

/** Text of a field whose markup is nested elements (Atom's `type="xhtml"`) rather than escaped. */
function nestedText(value: unknown): string {
	if (typeof value === "string") return value;
	if (Array.isArray(value)) return value.map(nestedText).join(" ");
	if (!isNode(value)) return "";
	return Object.entries(value)
		.filter(([name]) => !/^(@_|script$|style$)/i.test(name))
		.map(([, child]) => nestedText(child))
		.join(" ");
}

function cleanText(value: unknown, maxLength: number): string | null {
	const first = asArray(value)[0];
	const text =
		isNode(first) && first["@_type"] === "xhtml"
			? nestedText(first)
			: textOf(first);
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

/** Applies a node's `xml:base` (RFC 4287 §2) to the base it inherits. */
function scopedBase(node: Node, inherited: string): string {
	const base = node["@_xml:base"];
	if (typeof base !== "string") return inherited;
	try {
		return new URL(base.trim(), inherited).href;
	} catch {
		return inherited;
	}
}

function atomLink(value: unknown, base: string): string | null {
	const links = asArray(value).filter(isNode);
	const alternate =
		links.find((link) => (link["@_rel"] ?? "alternate") === "alternate") ??
		links[0];
	const href = alternate?.["@_href"];
	if (typeof href === "string")
		return httpUrl(href, scopedBase(alternate, base));
	return httpUrl(textOf(value), base);
}

function rssLink(value: unknown): string | null {
	for (const link of asArray(value)) {
		if (typeof link === "string") return link;
		if (isNode(link) && typeof link["@_href"] === "string")
			if ((link["@_rel"] ?? "alternate") === "alternate") return link["@_href"];
	}
	return null;
}

/** A GUID is a link only when it doesn't opt out and is an absolute http(s) URL. */
function permalinkGuid(value: unknown): string | null {
	const first = asArray(value)[0];
	if (isNode(first) && first["@_isPermaLink"] === "false") return null;
	const text = textOf(first);
	if (!text) return null;
	try {
		const url = new URL(text.trim());
		return url.protocol === "http:" || url.protocol === "https:"
			? url.href
			: null;
	} catch {
		return null;
	}
}

/** An undated post counts as new: it is dated by its first fetch. */
function newestFirst(items: ParsedItem[]): ParsedItem[] {
	return items
		.map((item) => ({
			item,
			time: item.publishedAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
		}))
		.sort((a, b) => b.time - a.time)
		.map(({ item }) => item);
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
				link: rssLink(entry.link) ?? permalinkGuid(entry.guid),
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
				link: atomLink(entry.link, scopedBase(entry, base)),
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
		items: newestFirst(items).slice(0, MAX_ITEMS_PER_FETCH),
	};
}

/**
 * Reads a well-formed RSS 2.0, RSS 1.0 or Atom document; null when it is none
 * of them. Items come newest first, text plain (tags dropped) and links only
 * when they are http(s). An `atom:` prefix is dropped so prefixed Atom reads
 * like default-namespace Atom; other prefixes stay, so `dc:title` never
 * stands in for `title`.
 */
export function parseFeed(xml: string, feedUrl: string): ParsedFeed | null {
	if (/<!DOCTYPE/i.test(xml) && /<!ENTITY/i.test(xml)) return null;
	if (XMLValidator.validate(xml) !== true) return null;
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
		const base = scopedBase(atom, feedUrl);
		return finish(
			feedUrl,
			atom,
			atomLink(atom.link, base),
			atomItems(atom.entry, base),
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
