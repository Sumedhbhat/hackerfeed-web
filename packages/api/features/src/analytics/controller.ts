import { CurrentReader } from "@hackerfeed/api-auth";
import { analyticsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect } from "effect";
import { ReadingActivityService } from "./service";

export const analyticsController = Effect.gen(function* () {
	const { appUserId } = yield* CurrentReader;
	const activity = yield* ReadingActivityService;

	return analyticsRpcs.of({
		"analytics.readingDays": ({ timeZone }) =>
			activity.listReadingDays(appUserId, timeZone),
	});
});
