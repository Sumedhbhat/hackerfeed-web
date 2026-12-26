import { isPushServiceEndpoint } from "@hackerfeed/entity-state/notifications";
import { vi } from "vitest";
import { type DailyPapersEntry, dailyPapersEntry } from "./data";

/**
 * Hugging Face Daily Papers. Every date serves `DEFAULT_EDITION` unless the
 * test publishes another edition for it or makes the next requests fail.
 */
export function createFakeHuggingFace() {
	const editions = new Map<string, DailyPapersEntry[]>();
	const overrides: Array<() => Response> = [];
	const requests: Request[] = [];

	function respondNext(respond: () => Response, { times = 1 } = {}) {
		for (let index = 0; index < times; index++) overrides.push(respond);
	}

	return {
		requests,
		publish(editionDate: string, entries: DailyPapersEntry[]) {
			editions.set(editionDate, entries);
		},
		/** The next `times` requests get `respond()` (which may throw) instead. */
		respondNext,
		/** The next `times` requests answer `status` before the API recovers. */
		failNext(
			status: number,
			{
				times = 1,
				retryAfter = "0",
			}: { times?: number; retryAfter?: string | null } = {},
		) {
			const headers: HeadersInit =
				retryAfter === null ? {} : { "Retry-After": retryAfter };
			respondNext(
				() => Response.json({ error: "Unavailable" }, { status, headers }),
				{ times },
			);
		},
		handle(request: Request): Response | undefined {
			const url = new URL(request.url);
			if (url.hostname !== "huggingface.co") return undefined;
			if (url.pathname !== "/api/daily_papers") {
				return Response.json({ error: "Not found" }, { status: 404 });
			}
			requests.push(request);
			const override = overrides.shift();
			if (override) return override();
			const editionDate = url.searchParams.get("date") ?? "";
			return Response.json(editions.get(editionDate) ?? DEFAULT_EDITION);
		},
	};
}

export function createFakePushService() {
	const requests: Request[] = [];
	const statuses = new Map<string, number>();

	return {
		requests,
		respondTo(endpoint: string, status: number) {
			statuses.set(endpoint, status);
		},
		handle(request: Request): Response | undefined {
			if (!isPushServiceEndpoint(request.url)) return undefined;
			requests.push(request);
			return new Response(null, { status: statuses.get(request.url) ?? 201 });
		},
	};
}

export const pushEndpoint = (id: string) =>
	`https://fcm.googleapis.com/fcm/send/${id}`;

export async function createVapidKeys() {
	const pair = await crypto.subtle.generateKey(
		{ name: "ECDSA", namedCurve: "P-256" },
		true,
		["sign", "verify"],
	);
	const raw = new Uint8Array(
		await crypto.subtle.exportKey("raw", pair.publicKey),
	);
	const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
	if (!d) throw new Error("Exported VAPID key has no private part");
	return {
		publicKey: Buffer.from(raw).toString("base64url"),
		privateKey: d,
		verifyKey: pair.publicKey,
	};
}

export const DEFAULT_EDITION = [
	dailyPapersEntry({ arxivId: "2606.00001", title: "First Paper" }),
	dailyPapersEntry({ arxivId: "2606.00002", title: "Second Paper" }),
];

type PostedStory = {
	hnStoryId: number;
	title: string;
	url: string | null;
	points: number;
	commentCount: number;
	postedAt: Date;
};

/**
 * Hacker News search on Algolia. It answers with the stories a test has
 * `post`ed, filtered by the request's posted-time and points bounds.
 */
export function createFakeHackerNewsSearch() {
	const posted: PostedStory[] = [];
	const failures: number[] = [];
	const requests: Request[] = [];

	function bounds(filters: string) {
		const bound = (name: string, op: string) => {
			const match = new RegExp(`${name}${op}(\\d+)`).exec(filters);
			return match?.[1] === undefined ? undefined : Number(match[1]);
		};
		return {
			from: bound("created_at_i", ">=") ?? 0,
			to: bound("created_at_i", "<") ?? Number.POSITIVE_INFINITY,
			minPoints: bound("points", ">=") ?? 0,
		};
	}

	return {
		requests,
		post(...stories: PostedStory[]) {
			posted.push(...stories);
		},
		failNext(status: number) {
			failures.push(status);
		},
		handle(request: Request): Response | undefined {
			const url = new URL(request.url);
			if (url.hostname !== "hn.algolia.com") return undefined;
			if (url.pathname !== "/api/v1/search_by_date") {
				return Response.json({ error: "Not found" }, { status: 404 });
			}
			requests.push(request);
			const status = failures.shift();
			if (status) return Response.json({ error: "Unavailable" }, { status });
			const { from, to, minPoints } = bounds(
				url.searchParams.get("numericFilters") ?? "",
			);
			const hits = posted
				.filter((story) => {
					const seconds = Math.floor(story.postedAt.getTime() / 1000);
					return seconds >= from && seconds < to && story.points >= minPoints;
				})
				.map((story) => ({
					objectID: String(story.hnStoryId),
					title: story.title,
					url: story.url,
					points: story.points,
					num_comments: story.commentCount,
					created_at_i: Math.floor(story.postedAt.getTime() / 1000),
				}));
			return Response.json({ hits });
		},
	};
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

type ExternalService = { handle(request: Request): Response | undefined };

/**
 * Routes `fetch` to the fakes for the services HackerFeed doesn't run, until
 * the returned function is called. Only those fakes and the local D1 answer;
 * any other request fails the test, so nothing leaves the machine.
 */
export function interceptExternalServices(services: ExternalService[]) {
	const realFetch = globalThis.fetch;
	const spy = vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async (input, init) => {
			const request = new Request(input, init);
			const url = new URL(request.url);
			if (LOCAL_HOSTS.has(url.hostname)) return realFetch(input, init);
			for (const service of services) {
				const response = service.handle(request);
				if (response) return response;
			}
			throw new Error(
				`${request.method} ${url.origin}${url.pathname} is not faked. Add a fake for it next to the others (auth or features ./testing).`,
			);
		});
	return () => spy.mockRestore();
}
