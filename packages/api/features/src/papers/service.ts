import type {
	PaperEdition,
	PopularPaperKeyword,
} from "@hackerfeed/entity-state/papers";
import { Context, Effect, Layer, Option } from "effect";
import { projectPaperPresentation } from "./paper-presentation";
import { type EditionPaper, PaperRepository } from "./repository";

function getPopularKeywords(papers: EditionPaper[]): PopularPaperKeyword[] {
	const keywords = new Map<
		string,
		{ keyword: string; paperCount: number; totalUpvotes: number }
	>();

	for (const paper of papers) {
		for (const keyword of new Set(paper.keywords)) {
			const total = keywords.get(keyword) ?? {
				keyword,
				paperCount: 0,
				totalUpvotes: 0,
			};
			total.paperCount += 1;
			total.totalUpvotes += paper.upvotes;
			keywords.set(keyword, total);
		}
	}

	return Array.from(keywords.values()).sort(
		(left, right) =>
			right.paperCount - left.paperCount ||
			right.totalUpvotes - left.totalUpvotes ||
			left.keyword.localeCompare(right.keyword),
	);
}

export class PaperFeedService extends Context.Service<
	PaperFeedService,
	{ getEdition(requestedDate?: string): Effect.Effect<PaperEdition> }
>()("@hackerfeed/api-features/PaperFeedService") {
	static readonly layer = Layer.effect(
		PaperFeedService,
		Effect.gen(function* () {
			const repository = yield* PaperRepository;

			return {
				getEdition: Effect.fn("PaperFeedService.getEdition")(
					function* (requestedDate) {
						const found = yield* repository.findEditionDate(requestedDate);
						if (Option.isNone(found))
							return { editionDate: null, papers: [], popularKeywords: [] };

						const papers = yield* repository.listEdition(found.value);
						return {
							editionDate: found.value,
							papers: papers.map((paper) => ({
								...projectPaperPresentation(paper),
								entryPublishedAt: paper.entryPublishedAt,
								rank: paper.rank,
							})),
							popularKeywords: getPopularKeywords(papers),
						};
					},
				),
			};
		}),
	).pipe(Layer.provide(PaperRepository.layer));
}
