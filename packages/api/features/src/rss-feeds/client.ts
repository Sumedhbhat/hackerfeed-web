import type { RssFeedProblem } from "@hackerfeed/entity-state/rss-feeds";
import { createHttpClient } from "@hackerfeed/runtime/http";
import { logger } from "@hackerfeed/runtime/logger";
import { type ParsedFeed, parseFeed } from "./parse";

const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8_000;

export type FeedFetch = typeof fetch;

export type FeedFetchResult =
	| { ok: true; feed: ParsedFeed }
	| { ok: false; problem: RssFeedProblem };

const PRIVATE_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan"];

/**
 * Only public web addresses: http(s) on the default port, a host name rather
 * than an IP literal, and no credentials. Keeps the API from being pointed at
 * itself or a private network.
 */
export function isAllowedFeedUrl(url: URL): boolean {
	if (url.protocol !== "http:" && url.protocol !== "https:") return false;
	if (url.username || url.password || url.port) return false;
	const host = url.hostname.toLowerCase();
	if (!host.includes(".") || host.endsWith(".")) return false;
	if (host.startsWith("[") || /^[\d.]+$/.test(host)) return false;
	return !PRIVATE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

async function readCapped(response: Response): Promise<string | null> {
	const declared = Number(response.headers.get("content-length"));
	if (declared > MAX_FEED_BYTES) return null;
	if (!response.body) return "";
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > MAX_FEED_BYTES) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(bytes);
}

/** Fetches and parses a feed, following up to three redirects that stay on allowed addresses. */
export async function fetchFeed(
	feedUrl: string,
	fetchImpl?: FeedFetch,
): Promise<FeedFetchResult> {
	const http = createHttpClient({
		fetch: fetchImpl,
		timeout: FETCH_TIMEOUT_MS,
	});
	let url = new URL(feedUrl);

	for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
		if (!isAllowedFeedUrl(url))
			return { ok: false, problem: "blocked_address" };

		let response: Response;
		try {
			response = await http.get(url, {
				redirect: "manual",
				headers: {
					Accept:
						"application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1",
					"User-Agent": "HackerFeed RSS reader",
				},
			});
		} catch (error) {
			logger.info("RSS feed unreachable", { host: url.hostname, error });
			return { ok: false, problem: "unreachable" };
		}

		const location = response.headers.get("location");
		if (response.status >= 300 && response.status < 400 && location) {
			url = new URL(location, url);
			continue;
		}
		if (!response.ok) return { ok: false, problem: "http_error" };

		const xml = await readCapped(response);
		if (xml === null) return { ok: false, problem: "too_large" };
		const feed = parseFeed(xml, url.href);
		return feed ? { ok: true, feed } : { ok: false, problem: "not_a_feed" };
	}

	return { ok: false, problem: "unreachable" };
}
