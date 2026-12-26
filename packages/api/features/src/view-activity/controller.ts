import { CurrentReader } from "@hackerfeed/api-auth";
import { viewsRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { PaperRepository } from "../papers/repository";
import { ViewActivityRepository } from "./repository";

export const viewsController = viewsRpcs
	.toLayer(
		Effect.gen(function* () {
			const { appUserId } = yield* CurrentReader;
			const views = yield* ViewActivityRepository;
			const papers = yield* PaperRepository;

			return viewsRpcs.of({
				"views.story": ({ story, action }) =>
					views.recordStoryView(appUserId, story, action),
				"views.storiesLastViewed": ({ hnStoryIds }) =>
					views.listStoriesLastViewed(appUserId, hnStoryIds),
				"views.paper": ({ arxivId, action }) =>
					Effect.flatMap(papers.getId(arxivId), (paperId) =>
						views.recordPaperView(appUserId, paperId, action),
					),
			});
		}),
	)
	.pipe(Layer.provide([ViewActivityRepository.layer, PaperRepository.layer]));
