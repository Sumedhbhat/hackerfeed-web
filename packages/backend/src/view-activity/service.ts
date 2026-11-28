import "@tanstack/react-start/server-only";

import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type {
	PaperViewAction,
	StoryLastViewed,
	StoryViewAction,
} from "@hackerfeed/entity-state/view-activity";
import {
	type AuthenticatedWorkosUser,
	resolveCurrentWorkosUser,
} from "../auth/current-user";
import type { DatabaseContext } from "../database/client";
import { createUserServiceFromDatabase } from "../users/service";
import { createViewActivityRepository } from "./repository";

type CurrentUserInput = Parameters<typeof resolveCurrentWorkosUser>[0];

type ViewActivityRepositoryDependency = {
	recordStoryView(
		appUserId: string,
		story: HackerNewsStoryRecord,
		action: StoryViewAction,
	): PromiseLike<void>;
	listStoriesLastViewed(
		appUserId: string,
		hnStoryIds: number[],
	): PromiseLike<StoryLastViewed[]>;
	findPaperByArxivId(arxivId: string): PromiseLike<{ id: string } | null>;
	recordPaperView(
		appUserId: string,
		paperId: string,
		action: PaperViewAction,
	): PromiseLike<void>;
};

type UserServiceDependency = {
	getOrCreateAppUser(
		identity: AuthenticatedWorkosUser,
	): PromiseLike<{ id: string }>;
};

export class ViewedPaperNotFoundError extends Error {
	constructor(arxivId: string) {
		super(`Paper ${arxivId} was not found`);
		this.name = "ViewedPaperNotFoundError";
	}
}

export function createViewActivityService(
	views: ViewActivityRepositoryDependency,
	users: UserServiceDependency,
) {
	async function getAppUser(user: CurrentUserInput) {
		const identity = resolveCurrentWorkosUser(user);
		return users.getOrCreateAppUser(identity);
	}

	return {
		async recordStoryView(
			user: CurrentUserInput,
			story: HackerNewsStoryRecord,
			action: StoryViewAction,
		): Promise<void> {
			const appUser = await getAppUser(user);
			await views.recordStoryView(appUser.id, story, action);
		},

		async listStoriesLastViewed(
			user: CurrentUserInput,
			hnStoryIds: number[],
		): Promise<StoryLastViewed[]> {
			const appUser = await getAppUser(user);
			return views.listStoriesLastViewed(appUser.id, hnStoryIds);
		},

		async recordPaperView(
			user: CurrentUserInput,
			arxivId: string,
			action: PaperViewAction,
		): Promise<void> {
			const appUser = await getAppUser(user);
			const paper = await views.findPaperByArxivId(arxivId);
			if (!paper) throw new ViewedPaperNotFoundError(arxivId);

			await views.recordPaperView(appUser.id, paper.id, action);
		},
	};
}

export function createViewActivityServiceFromDatabase(
	database: DatabaseContext,
) {
	return createViewActivityService(
		createViewActivityRepository(database),
		createUserServiceFromDatabase(database),
	);
}

export type ViewActivityService = ReturnType<typeof createViewActivityService>;
