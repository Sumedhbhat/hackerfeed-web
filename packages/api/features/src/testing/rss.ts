export type FakeFeedItem = {
	guid: string;
	title: string;
	link?: string;
	pubDate?: string;
	description?: string;
};

export function rssDocument({
	title = "Systems Weekly",
	link = "https://systems.example.com/",
	items,
}: {
	title?: string;
	link?: string;
	items: FakeFeedItem[];
}) {
	const entries = items
		.map(
			(item) => `<item>
	<guid>${item.guid}</guid>
	<title>${item.title}</title>
	${item.link ? `<link>${item.link}</link>` : ""}
	${item.pubDate ? `<pubDate>${item.pubDate}</pubDate>` : ""}
	${item.description ? `<description>${item.description}</description>` : ""}
</item>`,
		)
		.join("\n");
	return `<?xml version="1.0"?>
<rss version="2.0"><channel>
	<title>${title}</title>
	<link>${link}</link>
	<description>Notes on systems.</description>
	${entries}
</channel></rss>`;
}

/**
 * Sites serving RSS under feeds.example.com. A path answers what the test
 * published there, or 404.
 */
export function createFakeFeeds() {
	const documents = new Map<string, () => Response>();
	const requests: Request[] = [];
	let beforeNext: (() => Promise<void>) | undefined;

	return {
		requests,
		publish(
			path: string,
			body: string,
			{
				status = 200,
				headers = {},
			}: { status?: number; headers?: HeadersInit } = {},
		) {
			documents.set(
				path,
				() =>
					new Response(body, {
						status,
						headers: { "Content-Type": "application/rss+xml", ...headers },
					}),
			);
		},
		/** Runs `action` before answering the next request, e.g. to race it. */
		beforeNextResponse(action: () => Promise<void>) {
			beforeNext = action;
		},
		redirect(path: string, location: string) {
			documents.set(
				path,
				() =>
					new Response(null, { status: 301, headers: { Location: location } }),
			);
		},
		handle(request: Request): Promise<Response> | undefined {
			const url = new URL(request.url);
			if (url.hostname !== "feeds.example.com") return undefined;
			requests.push(request);
			const action = beforeNext;
			beforeNext = undefined;
			return (action?.() ?? Promise.resolve()).then(
				() =>
					documents.get(url.pathname)?.() ??
					new Response("Not found", { status: 404 }),
			);
		},
	};
}
