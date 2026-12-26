import { Cause, Clock, Context, Effect, Layer } from "effect";
import { getPreviousIndiaEditionDate } from "./edition-date";
import { editionUrl, HuggingFace, type HuggingFaceError } from "./hugging-face";
import {
	type IngestionCounts,
	IngestionRepository,
} from "./ingestion-repository";

export type IngestionResult = IngestionCounts & {
	runId: string;
	editionDate: string;
	fetched: number;
};

const now = Effect.map(
	Clock.currentTimeMillis,
	(milliseconds) => new Date(milliseconds),
);
const timestamp = Effect.map(now, (date) => date.toISOString());

function errorMessage(cause: Cause.Cause<unknown>): string {
	const error = Cause.squash(cause);
	return error instanceof Error ? error.message : String(error);
}

/** The nightly job: stores Hugging Face's previous India-day edition and records the run. */
export class PaperIngestion extends Context.Service<
	PaperIngestion,
	{ readonly run: Effect.Effect<IngestionResult, HuggingFaceError> }
>()("@hackerfeed/api-features/PaperIngestion") {
	static readonly layer = Layer.effect(
		PaperIngestion,
		Effect.gen(function* () {
			const huggingFace = yield* HuggingFace;
			const repository = yield* IngestionRepository;

			const ingest = Effect.fn("PaperIngestion.ingest")(function* (
				runId: string,
				editionDate: string,
			) {
				const entries = yield* huggingFace.fetchEdition(editionDate);
				const counts = yield* repository.persistEdition(
					editionDate,
					entries,
					yield* timestamp,
				);
				yield* repository.finishRunSuccess(
					runId,
					yield* timestamp,
					entries.length,
					counts,
				);
				return { ...counts, runId, editionDate, fetched: entries.length };
			});

			const markFailed = Effect.fn("PaperIngestion.markFailed")(
				function* (runId: string, cause: Cause.Cause<unknown>) {
					yield* repository.finishRunFailed(
						runId,
						yield* timestamp,
						errorMessage(cause),
					);
				},
				Effect.catchCause((cause) =>
					Effect.logError(
						"Failed to mark Hugging Face ingestion run as failed",
						cause,
					),
				),
			);

			const run = Effect.gen(function* () {
				const editionDate = getPreviousIndiaEditionDate(yield* now);
				const runId = yield* repository.createRun({
					editionDate,
					startedAt: yield* timestamp,
					sourceUrl: editionUrl(editionDate),
				});
				return yield* ingest(runId, editionDate).pipe(
					Effect.tapCause((cause) => markFailed(runId, cause)),
				);
			}).pipe(Effect.withSpan("PaperIngestion.run"));

			return { run };
		}),
	).pipe(Layer.provide([HuggingFace.layer, IngestionRepository.layer]));
}
