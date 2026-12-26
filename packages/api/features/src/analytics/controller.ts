import { CurrentReader } from "@hackerfeed/api-auth";
import { analyticsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { ReadingActivityService } from "./service";

export const analyticsController = analyticsRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const activity = yield* ReadingActivityService;

			return analyticsRpcs.of({
				"analytics.readingDays": ({ timeZone }) =>
					activity.listReadingDays(appUserId, timeZone),
			});
		}),
	)
	.pipe(Layer.provide(ReadingActivityService.layer));
