import { resolvePrincipal } from "@hackerfeed/api-auth";
import { layerD1 } from "@hackerfeed/api-database/client";
import type { TestDatabase } from "@hackerfeed/api-database/testing";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { PaperIngestion } from "../papers/ingestion";
import { createTestClock } from "./clock";
import type { DailyPapersEntry } from "./data";
import type { createFakeHuggingFace } from "./external-services";

const DAY_MS = 86_400_000;

/** When the nightly job runs to ingest this edition (India's next morning). */
export function nightlyRunFor(editionDate: string): Date {
	return new Date(Date.parse(`${editionDate}T00:00:00.000Z`) + DAY_MS);
}

/**
 * Puts papers in the database the way production does: Hugging Face
 * publishes the edition and the nightly job ingests it.
 */
export function ingestEdition(
	{
		database,
		huggingFace,
	}: {
		database: TestDatabase;
		huggingFace: ReturnType<typeof createFakeHuggingFace>;
	},
	editionDate: string,
	entries?: DailyPapersEntry[],
) {
	if (entries) huggingFace.publish(editionDate, entries);
	return PaperIngestion.use((ingestion) => ingestion.run).pipe(
		Effect.provide(PaperIngestion.layer),
		Effect.provide([layerD1(database.$client), FetchHttpClient.layer]),
		createTestClock(nightlyRunFor(editionDate)).use,
		Effect.runPromise,
	);
}

/** The reader's `app_users.id`, creating the reader as their first request would. */
export async function appUserIdOf(
	database: TestDatabase,
	workosUserId: string,
): Promise<string> {
	const principal = await resolvePrincipal(workosUserId).pipe(
		Effect.provide(layerD1(database.$client)),
		Effect.runPromise,
	);
	return principal.appUserId;
}
