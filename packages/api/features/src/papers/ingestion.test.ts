import { layerD1 } from "@hackerfeed/api-database/client";
import type { TestDatabase } from "@hackerfeed/api-database/testing";
import {
	decodeHuggingFaceDailyPapers,
	normalizeKeyword,
} from "@hackerfeed/entity-state/papers/huggingface";
import {
	hfDailyPaperEntries,
	hfIngestionRuns,
	hfPaperAuthors,
	hfPaperKeywords,
	hfPapers,
} from "@hackerfeed/entity-state/tables";
import { asc, eq } from "drizzle-orm";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "../test";
import { createTestClock } from "../testing/clock";
import { dailyPapersEntry } from "../testing/data";
import { ingestEdition, nightlyRunFor } from "../testing/seed";
import { getPreviousIndiaEditionDate } from "./edition-date";
import { HuggingFace } from "./hugging-face";
import { PaperFeedService } from "./service";

const EDITION = "2026-06-20";

const readEdition = (database: TestDatabase) =>
	PaperFeedService.use((feed) => feed.getEdition(EDITION)).pipe(
		Effect.provide(PaperFeedService.layer),
		Effect.provide(layerD1(database.$client)),
		Effect.runPromise,
	);

describe("which edition the nightly job ingests", () => {
	test("the previous India-local calendar date", () => {
		expect(
			getPreviousIndiaEditionDate(new Date("2026-06-12T23:30:00.000Z")),
		).toBe("2026-06-12");
	});

	test("switches at India's midnight, not UTC's", () => {
		expect(
			getPreviousIndiaEditionDate(new Date("2026-01-01T18:29:59.999Z")),
		).toBe("2025-12-31");
		expect(
			getPreviousIndiaEditionDate(new Date("2026-01-01T18:30:00.000Z")),
		).toBe("2026-01-01");
	});
});

describe("a successful nightly run", () => {
	test(
		"asks Hugging Face for one 100-paper edition",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			await ingestEdition({ database, huggingFace }, EDITION);

			expect(huggingFace.requests).toHaveLength(1);
			const [request] = huggingFace.requests;
			expect(request?.url).toBe(
				`https://huggingface.co/api/daily_papers?date=${EDITION}&limit=100&sort=publishedAt`,
			);
			expect(request?.headers.get("accept")).toBe("application/json");
			expect(request?.headers.get("user-agent")).toBe("hackerfeed-web/1.0");
		},
	);

	test(
		"stores the edition the paper feed serves",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const result = await ingestEdition({ database, huggingFace }, EDITION, [
				dailyPapersEntry({ arxivId: "2606.00001", title: "First" }),
				dailyPapersEntry({ arxivId: "2606.00002", title: "Second" }),
			]);

			expect(result).toMatchObject({
				editionDate: EDITION,
				fetched: 2,
				papers: 2,
				authors: 2,
				organizations: 1,
				dailyEntries: 2,
			});
			const edition = await readEdition(database);
			expect(edition.papers.map((paper) => paper.title)).toEqual([
				"First",
				"Second",
			]);
		},
	);

	test(
		"records the run and its counts",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			const { runId } = await ingestEdition({ database, huggingFace }, EDITION);

			const [run] = await database
				.select()
				.from(hfIngestionRuns)
				.where(eq(hfIngestionRuns.id, runId));
			expect(run).toMatchObject({
				editionDate: EDITION,
				status: "success",
				startedAt: nightlyRunFor(EDITION).toISOString(),
				finishedAt: nightlyRunFor(EDITION).toISOString(),
				sourceUrl: `https://huggingface.co/api/daily_papers?date=${EDITION}&limit=100&sort=publishedAt`,
				fetchedCount: 2,
				upsertedPaperCount: 2,
				upsertedDailyEntryCount: 2,
				errorMessage: null,
			});
		},
	);
});

describe("running the same edition again", () => {
	test(
		"updates papers in place and follows Hugging Face's new order",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			await ingestEdition({ database, huggingFace }, EDITION, [
				dailyPapersEntry({ arxivId: "2606.00001", title: "First" }),
				dailyPapersEntry({ arxivId: "2606.00002", title: "Second" }),
			]);
			await ingestEdition({ database, huggingFace }, EDITION, [
				dailyPapersEntry({ arxivId: "2606.00002", title: "Second, revised" }),
				dailyPapersEntry({ arxivId: "2606.00001", title: "First" }),
			]);

			expect(await database.select().from(hfPapers)).toHaveLength(2);
			const edition = await readEdition(database);
			expect(edition.papers.map((paper) => paper.title)).toEqual([
				"Second, revised",
				"First",
			]);
		},
	);

	test(
		"replaces a returned paper's authors and keywords and leaves the others alone",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			await ingestEdition({ database, huggingFace }, EDITION, [
				dailyPapersEntry({ arxivId: "2606.00001", keywords: ["Agents"] }),
				dailyPapersEntry({ arxivId: "2606.00002", keywords: ["Robotics"] }),
			]);
			await ingestEdition({ database, huggingFace }, EDITION, [
				dailyPapersEntry({
					arxivId: "2606.00001",
					keywords: ["  Large   Language Models ", "Agents"],
					authors: ["Ada Lovelace", "Grace Hopper"],
				}),
			]);

			const keywords = await database
				.select({
					paperId: hfPaperKeywords.paperId,
					keyword: hfPaperKeywords.keywordNormalized,
				})
				.from(hfPaperKeywords)
				.orderBy(asc(hfPaperKeywords.paperId), asc(hfPaperKeywords.position));
			expect(keywords).toEqual([
				{ paperId: "paper:2606.00001", keyword: "large language models" },
				{ paperId: "paper:2606.00001", keyword: "agents" },
				{ paperId: "paper:2606.00002", keyword: "robotics" },
			]);
			expect(
				await database
					.select()
					.from(hfPaperAuthors)
					.where(eq(hfPaperAuthors.paperId, "paper:2606.00001")),
			).toHaveLength(2);
			expect(
				await database
					.select({ paperId: hfDailyPaperEntries.paperId })
					.from(hfDailyPaperEntries)
					.orderBy(asc(hfDailyPaperEntries.rank)),
			).toEqual([
				{ paperId: "paper:2606.00001" },
				{ paperId: "paper:2606.00002" },
			]);
		},
	);
});

describe("when Hugging Face is unavailable", () => {
	test(
		"retries until it recovers",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			huggingFace.failNext(503, { times: 2 });

			const result = await ingestEdition({ database, huggingFace }, EDITION);

			expect(huggingFace.requests).toHaveLength(3);
			expect(result.fetched).toBe(2);
		},
	);

	test(
		"marks the run failed, keeps the error and stores nothing",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			huggingFace.failNext(503, { times: 3 });

			await expect(
				ingestEdition({ database, huggingFace }, EDITION),
			).rejects.toThrow("Hugging Face Daily Papers request failed with 503");

			expect(await database.select().from(hfIngestionRuns)).toMatchObject([
				{
					status: "failed",
					errorMessage: "Hugging Face Daily Papers request failed with 503",
				},
			]);
			expect(await database.select().from(hfPapers)).toEqual([]);
		},
	);

	test(
		"fails the run on a payload it can't read",
		INTEGRATION,
		async ({ database, huggingFace }) => {
			huggingFace.respondNext(() => Response.json([{ title: "No paper" }]));

			await expect(
				ingestEdition({ database, huggingFace }, EDITION),
			).rejects.toThrow();

			expect(await database.select().from(hfIngestionRuns)).toMatchObject([
				{ status: "failed" },
			]);
			expect(await database.select().from(hfDailyPaperEntries)).toEqual([]);
		},
	);
});

describe("retrying Hugging Face", () => {
	const fetchEdition = (editionDate = "2026-06-19") => {
		const clock = createTestClock(new Date("2026-06-21T00:00:00.000Z"));
		const request = HuggingFace.use((huggingFace) =>
			huggingFace.fetchEdition(editionDate),
		).pipe(
			Effect.provide(HuggingFace.layer),
			Effect.provide(FetchHttpClient.layer),
			clock.use,
			Effect.runPromise,
		);
		return { request, sleeps: clock.sleeps };
	};

	test.for([408, 429, 500, 503, 520])(
		"backs off 1s then 3s after %s",
		INTEGRATION,
		async (status, { huggingFace }) => {
			huggingFace.failNext(status, { times: 2, retryAfter: null });
			const { request, sleeps } = fetchEdition();

			await request;

			expect(huggingFace.requests).toHaveLength(3);
			expect(sleeps).toEqual([1_000, 3_000]);
		},
	);

	test("retries a network error", INTEGRATION, async ({ huggingFace }) => {
		huggingFace.respondNext(() => {
			throw new TypeError("network failure");
		});
		const { request, sleeps } = fetchEdition();

		await request;

		expect(huggingFace.requests).toHaveLength(2);
		expect(sleeps).toEqual([1_000]);
	});

	test(
		"gives up after three network errors with the last one",
		INTEGRATION,
		async ({ huggingFace }) => {
			const finalError = new TypeError("network unavailable");
			huggingFace.respondNext(
				() => {
					throw new TypeError("connection reset");
				},
				{ times: 2 },
			);
			huggingFace.respondNext(() => {
				throw finalError;
			});
			const { request, sleeps } = fetchEdition();

			await expect(request).rejects.toMatchObject({
				cause: { reason: { cause: finalError } },
			});
			expect(sleeps).toEqual([1_000, 3_000]);
		},
	);

	test(
		"does not retry a 4xx that would fail again",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.failNext(400);
			const { request, sleeps } = fetchEdition();

			await expect(request).rejects.toThrow("failed with 400");
			expect(huggingFace.requests).toHaveLength(1);
			expect(sleeps).toEqual([]);
		},
	);

	test(
		"does not retry a body that isn't JSON",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.respondNext(
				() =>
					new Response("not json", {
						headers: { "Content-Type": "application/json" },
					}),
			);
			const { request, sleeps } = fetchEdition();

			await expect(request).rejects.toMatchObject({
				message: expect.not.stringContaining("failed with 200"),
				cause: { reason: { _tag: "DecodeError" } },
			});
			expect(huggingFace.requests).toHaveLength(1);
			expect(sleeps).toEqual([]);
		},
	);

	test(
		"waits as long as Retry-After asks",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.failNext(429, { retryAfter: "120" });
			const { request, sleeps } = fetchEdition();

			await request;

			expect(sleeps).toEqual([120_000]);
		},
	);

	test(
		"gives up when Retry-After asks for more than two minutes",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.failNext(429, { retryAfter: "121" });
			const { request, sleeps } = fetchEdition();

			await expect(request).rejects.toMatchObject({
				cause: { response: { status: 429 } },
			});
			expect(sleeps).toEqual([]);
		},
	);

	test(
		"reads an HTTP-date Retry-After",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.failNext(503, {
				retryAfter: "Sun, 21 Jun 2026 00:00:05 GMT",
			});
			const { request, sleeps } = fetchEdition();

			await request;

			expect(sleeps).toEqual([5_000]);
		},
	);

	test(
		"falls back to 1s for a Retry-After it can't read",
		INTEGRATION,
		async ({ huggingFace }) => {
			huggingFace.failNext(429, { retryAfter: "not-a-delay" });
			const { request, sleeps } = fetchEdition();

			await request;

			expect(sleeps).toEqual([1_000]);
		},
	);

	test.for(["2026-02-29", "2026-04-31", "2026-13-01"])(
		"rejects the impossible date %s without asking",
		INTEGRATION,
		async (invalidDate, { huggingFace }) => {
			await expect(fetchEdition(invalidDate).request).rejects.toThrow(
				`Invalid Hugging Face edition date: ${invalidDate}`,
			);
			expect(huggingFace.requests).toEqual([]);
		},
	);
});

describe("reading Hugging Face's payload", () => {
	const decode = (payload: unknown) =>
		Effect.runPromise(decodeHuggingFaceDailyPapers(payload));

	test("normalizes keywords: trimmed, lower-case, single spaces", () => {
		expect(normalizeKeyword("  Large\t Language\n Models  ")).toBe(
			"large language models",
		);
	});

	test("returns typed entries with ordered authors and keywords", async () => {
		const [entry] = await decode([
			dailyPapersEntry({
				arxivId: "2606.12345",
				keywords: ["  Large   Language Models ", "Agents"],
			}),
		]);

		expect(entry).toMatchObject({
			rank: 1,
			entryPublishedAt: "2026-06-19T00:00:00.000Z",
			isAuthorParticipating: true,
			paper: {
				arxivId: "2606.12345",
				authors: [{ hfAuthorId: "author-2606.12345-0", position: 1 }],
				keywords: [
					{
						keywordNormalized: "large language models",
						keywordOriginal: "  Large   Language Models ",
						position: 1,
					},
					{
						keywordNormalized: "agents",
						keywordOriginal: "Agents",
						position: 2,
					},
				],
				organization: { hfOrganizationId: "org-1" },
			},
		});
	});

	test("rejects a malformed payload", async () => {
		const entry = dailyPapersEntry();
		await expect(
			decode([{ ...entry, paper: { ...entry.paper, authors: null } }]),
		).rejects.toThrow();
		await expect(decode({})).rejects.toThrow();
	});

	test.each([
		["collide once normalized", ["AI Agents", "  ai   agents "]],
		["are blank once normalized", [" \t\n "]],
	])("rejects keywords that %s", async (_, keywords) => {
		await expect(decode([dailyPapersEntry({ keywords })])).rejects.toThrow();
	});
});
