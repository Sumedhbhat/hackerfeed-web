export type DemoPost = {
	slug: string;
	title: string;
	summary: string;
	hoursAgo: number;
	author?: string;
};

export type DemoFeed = {
	name: string;
	url: string;
	site: string;
	description: string;
	format: "rss" | "atom";
	posts: DemoPost[];
};

/**
 * Made-up blogs on example domains, so previews can follow feeds without a
 * server. Post times count back from when the feed is fetched.
 */
export const DEMO_FEEDS: DemoFeed[] = [
	{
		name: "Systems Weekly",
		url: "https://systems.example.com/feed.xml",
		site: "https://systems.example.com/",
		description: "Notes on databases, kernels and the code between them.",
		format: "rss",
		posts: [
			{
				slug: "wal-in-practice",
				title: "Write-ahead logs in practice: what fsync really promises",
				summary:
					"A tour of what a database can and can't assume after fsync returns, with traces from three file systems.",
				hoursAgo: 2,
				author: "Mira Okafor",
			},
			{
				slug: "sqlite-at-the-edge",
				title: "Running SQLite at the edge without losing writes",
				summary:
					"Replicating a single-writer database across regions, and the two places it still surprised us.",
				hoursAgo: 9,
				author: "Mira Okafor",
			},
			{
				slug: "io-uring-notes",
				title: "io_uring for people who just want faster reads",
				summary:
					"Skip the theory: the three submission patterns that halved our read latency.",
				hoursAgo: 49,
			},
			{
				slug: "backpressure",
				title: "Backpressure is a feature, not a bug report",
				summary:
					"Why queues that never say no eventually say it all at once, and how to design for it.",
				hoursAgo: 96,
			},
			{
				slug: "cache-invalidation",
				title: "Cache invalidation, four ways, with the bugs each one brings",
				summary:
					"TTL, versioned keys, events and leases: what broke for us under each, and which we kept.",
				hoursAgo: 240,
				author: "Mira Okafor",
			},
			{
				slug: "raft-from-memory",
				title: "Writing Raft from memory, then checking it against the paper",
				summary:
					"The three details everyone forgets, found by a test that reorders messages.",
				hoursAgo: 1080,
				author: "Mira Okafor",
			},
		],
	},
	{
		name: "Paper Trail",
		url: "https://papertrail.example.org/atom.xml",
		site: "https://papertrail.example.org/",
		description: "Machine learning research, explained slowly.",
		format: "atom",
		posts: [
			{
				slug: "state-space-models",
				title: "State space models, explained with one diagram",
				summary:
					"What changes when a model keeps a running state instead of attending to every token.",
				hoursAgo: 5,
				author: "Theo Lindqvist",
			},
			{
				slug: "reading-ablation-tables",
				title: "How to read an ablation table without fooling yourself",
				summary:
					"A checklist for the table every paper has, and the questions it rarely answers.",
				hoursAgo: 7,
				author: "Theo Lindqvist",
			},
			{
				slug: "evaluation-leakage",
				title: "When your benchmark is already in the training data",
				summary:
					"Three cheap checks for leakage, run on two popular evaluation sets.",
				hoursAgo: 26,
				author: "Theo Lindqvist",
			},
			{
				slug: "small-models",
				title: "Small models that punch above their weight",
				summary:
					"Distillation, better data and longer training: which one actually did the work.",
				hoursAgo: 75,
			},
		],
	},
	{
		name: "Frontend Field Notes",
		url: "https://frontend.example.net/rss.xml",
		site: "https://frontend.example.net/",
		description: "Building fast interfaces for the web.",
		format: "rss",
		posts: [
			{
				slug: "view-transitions",
				title: "View transitions that don't fight your router",
				summary:
					"Animating between pages while keeping focus, scroll and the back button honest.",
				hoursAgo: 3,
			},
			{
				slug: "container-queries",
				title: "A year of container queries in production",
				summary:
					"What we deleted, what we kept, and the one layout we still do with media queries.",
				hoursAgo: 40,
			},
		],
	},
];

/** The feeds the demo reader follows when a preview opens (entities/rss-feeds.ts). */
export const DEMO_FOLLOWED_FEEDS = DEMO_FEEDS.slice(0, 2);

export const postUrl = (feed: DemoFeed, post: DemoPost) =>
	`${feed.site}${post.slug}`;

export const DEMO_SAMPLE_FEEDS = DEMO_FEEDS.map(({ name, url }) => ({
	name,
	url,
}));

const escapeXml = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function postedAt(post: DemoPost, now: number) {
	return new Date(now - post.hoursAgo * 3_600_000);
}

function rssDocument(feed: DemoFeed, now: number) {
	const items = feed.posts.map(
		(post) => `<item>
<title>${escapeXml(post.title)}</title>
<link>${postUrl(feed, post)}</link>
<guid>${postUrl(feed, post)}</guid>
<pubDate>${postedAt(post, now).toUTCString()}</pubDate>
<description>${escapeXml(`<p>${post.summary}</p>`)}</description>
${post.author ? `<dc:creator>${escapeXml(post.author)}</dc:creator>` : ""}
</item>`,
	);
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>
<title>${escapeXml(feed.name)}</title>
<link>${feed.site}</link>
<description>${escapeXml(feed.description)}</description>
${items.join("\n")}
</channel></rss>`;
}

function atomDocument(feed: DemoFeed, now: number) {
	const entries = feed.posts.map(
		(post) => `<entry>
<id>${postUrl(feed, post)}</id>
<title>${escapeXml(post.title)}</title>
<link rel="alternate" href="${postUrl(feed, post)}"/>
<published>${postedAt(post, now).toISOString()}</published>
<summary>${escapeXml(post.summary)}</summary>
${post.author ? `<author><name>${escapeXml(post.author)}</name></author>` : ""}
</entry>`,
	);
	return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${escapeXml(feed.name)}</title>
<subtitle>${escapeXml(feed.description)}</subtitle>
<link rel="self" href="${feed.url}"/>
<link href="${feed.site}"/>
${entries.join("\n")}
</feed>`;
}

/**
 * The demo API's `fetch`: answers the demo feeds itself and sends anything
 * else to the network, where most sites' CORS rules stop a browser reading
 * them, so the preview shows how a failed check looks.
 */
export const demoFeedFetch: typeof fetch = async (input, init) => {
	const request = new Request(input, init);
	const feed = DEMO_FEEDS.find((candidate) => candidate.url === request.url);
	if (!feed) return fetch(request);
	const now = Date.now();
	return new Response(
		feed.format === "rss" ? rssDocument(feed, now) : atomDocument(feed, now),
		{
			headers: {
				"Content-Type":
					feed.format === "rss"
						? "application/rss+xml"
						: "application/atom+xml",
			},
		},
	);
};
