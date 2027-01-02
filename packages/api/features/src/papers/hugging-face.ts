import {
	decodeHuggingFaceDailyPapers,
	type HuggingFaceDailyPaper,
} from "@hackerfeed/entity-state/papers/huggingface";
import { Context, Data, Effect, flow, Layer, Schedule } from "effect";
import {
	HttpClient,
	type HttpClientError,
	HttpClientRequest,
} from "effect/http";

const DAILY_PAPERS_URL = "https://huggingface.co/api/daily_papers";
const editionDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidEditionDate(value: string): boolean {
	const date = new Date(`${value}T00:00:00.000Z`);
	return (
		editionDatePattern.test(value) &&
		!Number.isNaN(date.getTime()) &&
		date.toISOString().slice(0, 10) === value
	);
}

export const editionParams = (editionDate: string) => ({
	date: editionDate,
	limit: "100",
	sort: "publishedAt",
});

export const editionUrl = (editionDate: string) =>
	`${DAILY_PAPERS_URL}?${new URLSearchParams(editionParams(editionDate))}`;

export class HuggingFaceError extends Data.TaggedError("HuggingFaceError")<{
	message: string;
	cause?: unknown;
}> {}

const requestFailed = (error: HttpClientError.HttpClientError) =>
	new HuggingFaceError({
		message: `Hugging Face Daily Papers request failed with ${error.reason._tag === "StatusCodeError" ? error.reason.response.status : error.message}`,
		cause: error,
	});

export class HuggingFace extends Context.Service<
	HuggingFace,
	{
		fetchEdition(
			editionDate: string,
		): Effect.Effect<HuggingFaceDailyPaper[], HuggingFaceError>;
	}
>()("@hackerfeed/api-features/HuggingFace") {
	static readonly layer = Layer.effect(
		HuggingFace,
		Effect.gen(function* () {
			const http = (yield* HttpClient.HttpClient).pipe(
				HttpClient.mapRequest(
					flow(
						HttpClientRequest.acceptJson,
						HttpClientRequest.setHeader("User-Agent", "hackerfeed-web/1.0"),
					),
				),
				HttpClient.filterStatusOk,
				HttpClient.timeout("10 seconds"),
				HttpClient.retryTransient({
					times: 2,
					while: (error) => (error.response?.status ?? 0) >= 500,
					schedule: Schedule.exponential("1 second", 3).pipe(
						Schedule.while(HttpClient.retryAfterAtMost("2 minutes")),
					),
				}),
			);

			return {
				fetchEdition: Effect.fn("HuggingFace.fetchEdition")(
					function* (editionDate) {
						if (!isValidEditionDate(editionDate))
							return yield* new HuggingFaceError({
								message: `Invalid Hugging Face edition date: ${editionDate}`,
							});

						const response = yield* http.get(DAILY_PAPERS_URL, {
							urlParams: editionParams(editionDate),
						});
						return yield* decodeHuggingFaceDailyPapers(
							yield* response.json,
						).pipe(
							Effect.mapError(
								(cause) =>
									new HuggingFaceError({
										message: `Hugging Face Daily Papers sent a payload we can't read: ${cause.message}`,
										cause,
									}),
							),
						);
					},
					Effect.catchTag("HttpClientError", (error) =>
						Effect.fail(requestFailed(error)),
					),
				),
			};
		}),
	);
}
