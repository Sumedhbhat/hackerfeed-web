import { papersRpcs } from "@hackerfeed/entity-state/contract";
import { Effect, Layer } from "effect";
import { PaperFeedService } from "./service";

export const papersController = papersRpcs
	.toLayer(
		Effect.gen(function* () {
			const feed = yield* PaperFeedService;

			return papersRpcs.of({
				"papers.edition": ({ editionDate }) => feed.getEdition(editionDate),
			});
		}),
	)
	.pipe(Layer.provide(PaperFeedService.layer));
