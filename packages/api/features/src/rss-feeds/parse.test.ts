import { describe, expect, test } from "vitest";
import { decodeFeed, isAllowedFeedUrl } from "./client";
import { parseFeed } from "./parse";

const FEED_URL = "https://blog.example.com/feed.xml";

describe("reading a feed", () => {
	test("reads RSS 2.0 with plain-text titles and summaries", () => {
		const feed = parseFeed(
			`<?xml version="1.0"?>
			<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>
				<title>Example &amp; Co</title>
				<link>https://blog.example.com/</link>
				<description>A blog.</description>
				<item>
					<title><![CDATA[Shipping <em>faster</em>]]></title>
					<link>/posts/faster</link>
					<guid isPermaLink="false">post-1</guid>
					<pubDate>Tue, 15 Dec 2026 09:30:00 GMT</pubDate>
					<description>&lt;p&gt;We cut build times &amp;amp; more.&lt;/p&gt;</description>
					<dc:creator>Ada</dc:creator>
				</item>
			</channel></rss>`,
			FEED_URL,
		);

		expect(feed).toEqual({
			title: "Example & Co",
			siteUrl: "https://blog.example.com/",
			description: "A blog.",
			items: [
				{
					guid: "post-1",
					title: "Shipping faster",
					url: "https://blog.example.com/posts/faster",
					summary: "We cut build times & more.",
					author: "Ada",
					publishedAt: new Date("2026-12-15T09:30:00Z"),
				},
			],
		});
	});

	test("reads Atom, preferring the alternate link", () => {
		const feed = parseFeed(
			`<feed xmlns="http://www.w3.org/2005/Atom">
				<title type="text">Research notes</title>
				<link rel="self" href="https://notes.example.org/atom.xml"/>
				<link href="https://notes.example.org/"/>
				<entry>
					<id>tag:notes.example.org,2026:1</id>
					<title>Attention, again</title>
					<link rel="alternate" href="https://notes.example.org/attention"/>
					<updated>2026-12-14T08:00:00Z</updated>
					<summary>Why it works.</summary>
					<author><name>Grace</name></author>
				</entry>
			</feed>`,
			"https://notes.example.org/atom.xml",
		);

		expect(feed?.title).toBe("Research notes");
		expect(feed?.siteUrl).toBe("https://notes.example.org/");
		expect(feed?.items).toEqual([
			{
				guid: "tag:notes.example.org,2026:1",
				title: "Attention, again",
				url: "https://notes.example.org/attention",
				summary: "Why it works.",
				author: "Grace",
				publishedAt: new Date("2026-12-14T08:00:00Z"),
			},
		]);
	});

	test("reads RSS 1.0 (RDF)", () => {
		const feed = parseFeed(
			`<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/">
				<channel><title>Old school</title><link>https://old.example.com/</link></channel>
				<item><title>One</title><link>https://old.example.com/1</link></item>
				<item><title>Two</title><link>https://old.example.com/2</link></item>
			</rdf:RDF>`,
			FEED_URL,
		);

		expect(feed?.items.map((item) => item.title)).toEqual(["One", "Two"]);
	});

	test("drops links that aren't http(s)", () => {
		const feed = parseFeed(
			`<rss><channel><title>T</title><link>javascript:alert(1)</link>
				<item><title>Bad</title><link>javascript:alert(1)</link></item>
			</channel></rss>`,
			FEED_URL,
		);

		expect(feed?.siteUrl).toBeNull();
		expect(feed?.items[0]?.url).toBeNull();
	});

	test("reads prefixed Atom and resolves entry links against the feed", () => {
		const feed = parseFeed(
			`<atom:feed xmlns:atom="http://www.w3.org/2005/Atom">
				<atom:title>Updates</atom:title>
				<atom:link href="/blog/"/>
				<atom:entry>
					<atom:id>1</atom:id>
					<atom:title>Release</atom:title>
					<atom:link href="post"/>
				</atom:entry>
			</atom:feed>`,
			"https://site.example.com/updates/atom.xml",
		);

		expect(feed?.title).toBe("Updates");
		expect(feed?.items[0]?.url).toBe("https://site.example.com/updates/post");
	});

	test("applies xml:base on the feed, the entry and the link", () => {
		const feed = parseFeed(
			`<feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://cdn.example.com/a/">
				<title>Based</title>
				<entry><id>1</id><title>Feed base</title><link href="one"/></entry>
				<entry xml:base="b/"><id>2</id><title>Entry base</title><link href="two"/></entry>
				<entry><id>3</id><title>Link base</title><link xml:base="/c/" href="three"/></entry>
			</feed>`,
			FEED_URL,
		);

		expect(feed?.items.map((item) => item.url)).toEqual([
			"https://cdn.example.com/a/one",
			"https://cdn.example.com/a/b/two",
			"https://cdn.example.com/c/three",
		]);
	});

	test("reads the RSS title and summary, not other namespaces' fields", () => {
		const feed = parseFeed(
			`<rss xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
				<itunes:title>Show</itunes:title><title>Podcast</title>
				<item><dc:title>Wrong</dc:title><itunes:title>Also wrong</itunes:title><title>Episode 1</title>
					<itunes:summary>Not this</itunes:summary><description>This</description></item>
			</channel></rss>`,
			FEED_URL,
		);

		expect(feed?.title).toBe("Podcast");
		expect(feed?.items[0]).toMatchObject({
			title: "Episode 1",
			summary: "This",
		});
	});

	test("drops script and style only up to their own closing tag", () => {
		const feed = parseFeed(
			`<rss><channel><title>T</title><item><title>S</title><description>${"<script>hidden</scriptx>still hidden</script>safe <scripts>shown</scripts>".replace(/</g, "&lt;").replace(/>/g, "&gt;")}</description></item></channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items[0]?.summary).toBe("safe shown");
	});

	test("keeps text whose lowercase form is longer", () => {
		const feed = parseFeed(
			`<rss><channel><title>T</title><item><title>S</title><description>${"İ".repeat(10)}&lt;script&gt;x&lt;/script&gt;safe</description></item></channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items[0]?.summary).toBe(`${"İ".repeat(10)} safe`);
	});

	test("rejects a link whose scoped base isn't http(s)", () => {
		const feed = parseFeed(
			`<feed xmlns="http://www.w3.org/2005/Atom"><title>F</title>
				<entry xml:base="ftp://files.example.com/dir/"><id>1</id><title>Ftp</title><link href="post"/></entry>
			</feed>`,
			FEED_URL,
		);

		expect(feed?.items[0]?.url).toBeNull();
	});

	test("keeps the newest 50 items, whatever order the feed lists them in", () => {
		const items = Array.from(
			{ length: 51 },
			(_, day) =>
				`<item><guid>${day}</guid><title>Day ${day}</title><pubDate>${new Date(Date.UTC(2026, 0, day + 1)).toUTCString()}</pubDate></item>`,
		);
		const feed = parseFeed(
			`<rss><channel><title>T</title>${items.join("")}</channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items).toHaveLength(50);
		expect(feed?.items[0]?.title).toBe("Day 50");
		expect(feed?.items.at(-1)?.title).toBe("Day 1");
	});

	test("keeps an undated post among more dated ones than it can hold", () => {
		const dated = Array.from(
			{ length: 60 },
			(_, index) =>
				`<item><guid>${index}</guid><title>Post ${index}</title><pubDate>${new Date(Date.UTC(2026, 0, index + 1)).toUTCString()}</pubDate></item>`,
		);
		const feed = parseFeed(
			`<rss version="2.0"><channel><title>T</title>${dated.join("")}<item><guid>u</guid><title>Undated</title></item></channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items).toHaveLength(50);
		expect(feed?.items[0].title).toBe("Undated");
	});

	test("reads XHTML titles and summaries", () => {
		const feed = parseFeed(
			`<feed xmlns="http://www.w3.org/2005/Atom"><title>T</title><entry>
				<id>urn:example:1</id>
				<title type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml">Hello</div></title>
				<summary type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml"><style>p{}</style><p>One.</p><p>Two.</p></div></summary>
			</entry></feed>`,
			FEED_URL,
		);

		expect(feed?.items).toMatchObject([
			{ title: "Hello", summary: "One. Two." },
		]);
	});

	test("accepts a post that only quotes an entity declaration", () => {
		const feed = parseFeed(
			`<rss version="2.0"><channel><title>T</title><item><title>XML</title><description><![CDATA[Write &lt;!ENTITY: <!ENTITY example "value">]]></description></item></channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items).toHaveLength(1);
	});

	test("links a GUID only when it is a permalink URL", () => {
		const feed = parseFeed(
			`<rss><channel><title>T</title>
				<item><title>Opaque</title><guid isPermaLink="false">post-1</guid></item>
				<item><title>Permalink</title><guid>https://blog.example.com/p/2</guid></item>
			</channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items.map((item) => [item.guid, item.url])).toEqual([
			["post-1", null],
			["https://blog.example.com/p/2", "https://blog.example.com/p/2"],
		]);
	});

	test("strips unfinished markup quickly", () => {
		const started = performance.now();
		const feed = parseFeed(
			`<rss><channel><title>T</title><item><title>Big</title><description>${"&lt;a".repeat(50_000)}</description></item></channel></rss>`,
			FEED_URL,
		);

		expect(feed?.items[0]?.summary).toBeNull();
		expect(performance.now() - started).toBeLessThan(500);
	});

	test.each([
		["an HTML page", "<!doctype html><html><body>Hi</body></html>"],
		["JSON", '{"items": []}'],
		["a cut-off document", "<rss><channel><title>Example</title>"],
		[
			"entity declarations",
			'<!DOCTYPE rss [<!ENTITY a "aaaa">]><rss><channel><title>&a;</title></channel></rss>',
		],
	])("is null for %s", (_, body) => {
		expect(parseFeed(body, FEED_URL)).toBeNull();
	});
});

describe("feed addresses", () => {
	test.each([
		"https://blog.example.com/feed.xml",
		"http://news.example.org/rss",
	])("allows %s", (url) => {
		expect(isAllowedFeedUrl(new URL(url))).toBe(true);
	});

	test.each([
		"ftp://example.com/feed",
		"http://localhost/feed",
		"http://printer.local/feed",
		"http://127.0.0.1/feed",
		"http://[::1]/feed",
		"http://169.254.169.254/latest",
		"https://example.com:8443/feed",
		"https://user:secret@example.com/feed",
		"http://intranet/feed",
	])("blocks %s", (url) => {
		expect(isAllowedFeedUrl(new URL(url))).toBe(false);
	});
});

describe("a feed's encoding", () => {
	const latin1 = (text: string) =>
		Uint8Array.from(text, (character) => character.charCodeAt(0));

	test.each([
		[
			"the response's charset",
			"<rss>Caf\u00e9</rss>",
			"text/xml; charset=ISO-8859-1",
		],
		[
			"the XML declaration",
			'<?xml version="1.0" encoding="ISO-8859-1"?><rss>Caf\u00e9</rss>',
			"text/xml",
		],
	])("comes from %s", (_, text, contentType) => {
		expect(decodeFeed(latin1(text), contentType)).toBe(text);
	});

	test("is UTF-8 with its byte order mark, whatever the response's charset", () => {
		const bytes = new TextEncoder().encode("\ufeff<rss>Caf\u00e9</rss>");

		expect(decodeFeed(bytes, "text/xml; charset=ISO-8859-1")).toBe(
			"<rss>Caf\u00e9</rss>",
		);
	});

	test.each([null, "text/xml; charset=nonsense"])(
		"is UTF-8 when the content type is %s",
		(contentType) => {
			expect(
				decodeFeed(
					new TextEncoder().encode("<rss>Caf\u00e9</rss>"),
					contentType,
				),
			).toBe("<rss>Caf\u00e9</rss>");
		},
	);
});
