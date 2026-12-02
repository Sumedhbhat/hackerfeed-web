import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type {
	PaperEdition,
	PopularPaperKeyword,
} from "@hackerfeed/entity-state/papers";
import { projectPaperPresentation } from "./paper-presentation";
import {
	createHuggingFacePaperFeedRepository,
	type PaperFeedRecord,
} from "./repository";

function getPopularKeywords(papers: PaperFeedRecord[]): PopularPaperKeyword[] {
	const keywords = new Map<string, PopularPaperKeyword>();

	for (const paper of papers) {
		for (const keyword of new Set(paper.keywords)) {
			const existing = keywords.get(keyword);
			if (existing) {
				existing.paperCount += 1;
				existing.totalUpvotes += paper.upvotes;
				continue;
			}

			keywords.set(keyword, {
				keyword,
				paperCount: 1,
				totalUpvotes: paper.upvotes,
			});
		}
	}

	return Array.from(keywords.values()).sort(
		(left, right) =>
			right.paperCount - left.paperCount ||
			right.totalUpvotes - left.totalUpvotes ||
			left.keyword.localeCompare(right.keyword),
	);
}

export function createHuggingFacePaperFeedService(database: DatabaseContext) {
	const repository = createHuggingFacePaperFeedRepository(database);

	return {
		async getEdition(requestedDate?: string): Promise<PaperEdition> {
			const editionDate = await repository.findEditionDate(requestedDate);
			if (!editionDate) {
				return { editionDate: null, papers: [], popularKeywords: [] };
			}

			const papers = await repository.listPapers(editionDate);
			return {
				editionDate,
				papers: papers.map((paper) => ({
					...projectPaperPresentation(paper),
					arxivId: paper.arxivId,
					authors: paper.authors,
					entryPublishedAt: paper.entryPublishedAt,
					keywords: paper.keywords,
					paperPublishedAt: paper.paperPublishedAt,
					rank: paper.rank,
					title: paper.title,
					upvotes: paper.upvotes,
				})),
				popularKeywords: getPopularKeywords(papers),
			};
		},
	};
}
