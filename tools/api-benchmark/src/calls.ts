const story = {
	by: "author1",
	descendants: 2,
	id: 1,
	kids: [1, 2],
	score: 1,
	text: null,
	time: 1_782_000_000,
	title: "A story about databases, part 1",
	type: "story",
	url: "https://example.com/posts/1",
};

/** What the app asks for most, from no query at all to its largest answers, and one write. */
export const CALLS: Record<string, unknown> = {
	"featureFlags.get": undefined,
	"settings.get": undefined,
	"views.storiesLastViewed": {
		hnStoryIds: Array.from({ length: 30 }, (_, i) => i + 1),
	},
	"favorites.list": undefined,
	"papers.edition": {},
	"analytics.readingDays": { timeZone: "Asia/Kolkata" },
	"favorites.add": story,
};

/** One call as each version of the API reads it: oRPC's until ADR 0003, then `effect/rpc`'s. */
export const encodeCall = (
	tag: string,
	input: unknown,
	wire: "orpc" | "effect",
) =>
	wire === "orpc"
		? {
				path: `/api/rpc/${tag.replace(".", "/")}`,
				body: input === undefined ? {} : { json: input },
			}
		: {
				path: "/api/rpc/",
				body: {
					_tag: "Request",
					id: "1",
					tag,
					payload: input ?? null,
					headers: [],
				},
			};
