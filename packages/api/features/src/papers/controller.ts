import { papersRpcs } from "@hackerfeed/entity-state/contract";
import { Effect } from "effect";
import { PaperFeedService } from "./service";

export const papersController = Effect.gen(function* () {
	const feed = yield* PaperFeedService;

	return papersRpcs.of({
		"papers.edition": ({ editionDate }) => feed.getEdition(editionDate),
	});
});
