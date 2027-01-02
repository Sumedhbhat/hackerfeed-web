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

function release(response: Response) {
	response.body?.cancel().catch(() => {});
}

function beforeDeadline<T>(promise: Promise<T>, signal: AbortSignal) {
	return new Promise<T>((resolve, reject) => {
		const abort = () => reject(signal.reason);
		if (signal.aborted) abort();
		signal.addEventListener("abort", abort, { once: true });
		promise.then(resolve, reject).finally(() => {
			signal.removeEventListener("abort", abort);
		});
	});
}

/** The byte order mark decides first, then the response's charset, then the XML declaration. */
export function decodeFeed(bytes: Uint8Array, contentType: string | null) {
	if (bytes[0] === 0xff && bytes[1] === 0xfe)
		return new TextDecoder("utf-16le").decode(bytes);
	if (bytes[0] === 0xfe && bytes[1] === 0xff)
		return new TextDecoder("utf-16be").decode(bytes);
	if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
		return new TextDecoder().decode(bytes);
	const declaration = new TextDecoder("latin1").decode(bytes.subarray(0, 200));
	const charset =
		/charset\s*=\s*["']?([\w.:-]+)/i.exec(contentType ?? "")?.[1] ??
		/^<\?xml[^>]*\sencoding\s*=\s*["']([\w.:-]+)/i.exec(declaration)?.[1];
	try {
		return new TextDecoder(charset ?? "utf-8").decode(bytes);
	} catch {
		return new TextDecoder().decode(bytes);
	}
}

async function readCapped(
	response: Response,
	signal: AbortSignal,
): Promise<string | null> {
	const declared = Number(response.headers.get("content-length"));
	if (declared > MAX_FEED_BYTES) {
		release(response);
		return null;
	}
	if (!response.body) return "";
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	try {
		for (;;) {
			const { done, value } = await beforeDeadline(reader.read(), signal);
			if (done) break;
			size += value.byteLength;
			if (size > MAX_FEED_BYTES) return null;
			chunks.push(value);
		}
	} finally {
		reader.cancel().catch(() => {});
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return decodeFeed(bytes, response.headers.get("content-type"));
}

async function fetchWithin(
	feedUrl: string,
	fetchImpl: FeedFetch | undefined,
	signal: AbortSignal,
): Promise<FeedFetchResult> {
	const http = createHttpClient({ fetch: fetchImpl, timeout: false });
	let url = new URL(feedUrl);

	for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
		if (!isAllowedFeedUrl(url))
			return { ok: false, problem: "blocked_address" };

		const response = await beforeDeadline(
			http.get(url, {
				signal,
				redirect: "manual",
				headers: {
					Accept:
						"application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1",
					"User-Agent": "HackerFeed RSS reader",
				},
			}),
			signal,
		);

		const location = response.headers.get("location");
		if (response.status >= 300 && response.status < 400 && location) {
			release(response);
			url = new URL(location, url);
			continue;
		}
		if (!response.ok) {
			release(response);
			return { ok: false, problem: "http_error" };
		}

		const xml = await readCapped(response, signal);
		if (xml === null) return { ok: false, problem: "too_large" };
		const feed = parseFeed(xml, url.href);
		return feed ? { ok: true, feed } : { ok: false, problem: "not_a_feed" };
	}

	return { ok: false, problem: "unreachable" };
}

/**
 * Fetches and parses a feed within one deadline, following up to three
 * redirects that stay on allowed addresses.
 */
export async function fetchFeed(
	feedUrl: string,
	fetchImpl?: FeedFetch,
): Promise<FeedFetchResult> {
	try {
		return await fetchWithin(
			feedUrl,
			fetchImpl,
			AbortSignal.timeout(FETCH_TIMEOUT_MS),
		);
	} catch (error) {
		logger.info("RSS feed unreachable", {
			host: new URL(feedUrl).hostname,
			error,
		});
		return { ok: false, problem: "unreachable" };
	}
}
