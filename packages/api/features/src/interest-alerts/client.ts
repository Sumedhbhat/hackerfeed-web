import { http } from "@hackerfeed/runtime/http";
import { logger } from "@hackerfeed/runtime/logger";
import { z } from "zod";
import type { RecentStory } from "./model/policy";

const SEARCH_URL = "https://hn.algolia.com/api/v1/search_by_date";
export const MIN_CANDIDATE_POINTS = 10;
const HITS_PER_PAGE = 1000;

const hitSchema = z.object({
	objectID: z.string().regex(/^\d+$/),
	title: z.string().nullish(),
	url: z.string().nullish(),
	points: z.number().int().nullish(),
	num_comments: z.number().int().nullish(),
	created_at_i: z.number().int(),
});

const responseSchema = z.object({ hits: z.array(z.unknown()) });

/**
 * Hacker News stories posted in [from, to) with at least
 * `MIN_CANDIDATE_POINTS`, from HN's Algolia search: one request, with
 * points, so a run doesn't fetch each story.
 */
export async function fetchStoriesPosted(
	from: Date,
	to: Date,
): Promise<RecentStory[]> {
	const url = new URL(SEARCH_URL);
	url.searchParams.set("tags", "story");
	url.searchParams.set(
		"numericFilters",
		[
			`created_at_i>=${Math.floor(from.getTime() / 1000)}`,
			`created_at_i<${Math.floor(to.getTime() / 1000)}`,
			`points>=${MIN_CANDIDATE_POINTS}`,
		].join(","),
	);
	url.searchParams.set("hitsPerPage", String(HITS_PER_PAGE));
	url.searchParams.set(
		"attributesToRetrieve",
		"objectID,title,url,points,num_comments,created_at_i",
	);

	const response = await http.get(url, {
		headers: {
			Accept: "application/json",
			"User-Agent": "hackerfeed-web/1.0",
		},
	});
	if (!response.ok) {
		throw new Error(`Hacker News search failed with ${response.status}`);
	}

	const { hits } = responseSchema.parse(await response.json());
	if (hits.length === 0 || hits.length >= HITS_PER_PAGE) {
		logger.warn("Hacker News search returned an unusual number of stories", {
			hits: hits.length,
			hours: (to.getTime() - from.getTime()) / 3_600_000,
		});
	}
	return hits.flatMap((raw) => {
		const hit = hitSchema.safeParse(raw);
		if (!hit.success || !hit.data.title) return [];
		return [
			{
				hnStoryId: Number(hit.data.objectID),
				title: hit.data.title,
				url: hit.data.url ?? null,
				points: hit.data.points ?? 0,
				commentCount: hit.data.num_comments ?? 0,
				postedAt: new Date(hit.data.created_at_i * 1000),
			},
		];
	});
}
