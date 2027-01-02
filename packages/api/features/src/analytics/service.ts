import {
	createReadingDateFormatter,
	type ReadingDay,
} from "@hackerfeed/entity-state/analytics";
import { Context, Effect, Layer } from "effect";
import { ReadingActivityRepository } from "./repository";

export class ReadingActivityService extends Context.Service<
	ReadingActivityService,
	{
		listReadingDays(
			appUserId: string,
			timeZone: string,
		): Effect.Effect<ReadingDay[]>;
	}
>()("@hackerfeed/api-features/ReadingActivityService") {
	static readonly layer = Layer.effect(
		ReadingActivityService,
		Effect.gen(function* () {
			const activity = yield* ReadingActivityRepository;

			const listReadingDays = Effect.fn(
				"ReadingActivityService.listReadingDays",
			)(function* (appUserId: string, timeZone: string) {
				const formatDate = createReadingDateFormatter(timeZone);
				const days = new Map<
					string,
					{ stories: Set<string>; papers: Set<string> }
				>();

				yield* activity.forEachRead(
					appUserId,
					({ occurredAt, storyId, paperId }) => {
						const date = formatDate(occurredAt.getTime());
						const day = days.get(date) ?? {
							stories: new Set<string>(),
							papers: new Set<string>(),
						};
						if (storyId !== null) day.stories.add(storyId);
						if (paperId !== null) day.papers.add(paperId);
						days.set(date, day);
					},
				);

				return [...days]
					.sort(([left], [right]) => left.localeCompare(right))
					.map(([date, { stories, papers }]) => ({
						date,
						stories: stories.size,
						papers: papers.size,
					}));
			});

			return { listReadingDays };
		}),
	).pipe(Layer.provide(ReadingActivityRepository.layer));
}
