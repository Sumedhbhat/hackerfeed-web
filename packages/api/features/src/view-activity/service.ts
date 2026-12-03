import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type {
	PaperViewAction,
	StoryLastViewed,
	StoryViewAction,
} from "@hackerfeed/entity-state/view-activity";
import { NotFoundError } from "../errors";
import { createViewActivityRepository } from "./repository";

export class ViewedPaperNotFoundError extends NotFoundError {
	constructor(arxivId: string) {
		super(`Paper ${arxivId} was not found`);
		this.name = "ViewedPaperNotFoundError";
	}
}

export function createViewActivityService(database: DatabaseContext) {
	const views = createViewActivityRepository(database);

	return {
		recordStoryView(
			appUserId: string,
			story: HackerNewsStoryRecord,
			action: StoryViewAction,
		): Promise<void> {
			return views.recordStoryView(appUserId, story, action);
		},

		listStoriesLastViewed(
			appUserId: string,
			hnStoryIds: number[],
		): Promise<StoryLastViewed[]> {
			return views.listStoriesLastViewed(appUserId, hnStoryIds);
		},

		async recordPaperView(
			appUserId: string,
			arxivId: string,
			action: PaperViewAction,
		): Promise<void> {
			const paper = await views.findPaperByArxivId(arxivId);
			if (!paper) throw new ViewedPaperNotFoundError(arxivId);

			await views.recordPaperView(appUserId, paper.id, action);
		},
	};
}
