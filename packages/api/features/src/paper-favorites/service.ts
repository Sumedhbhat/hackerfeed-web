import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type {
	PaperFavoritesListInput,
	PaperFavoritesListOutput,
} from "@hackerfeed/entity-state/paper-favorites";
import { z } from "zod";
import { InvalidInputError, NotFoundError } from "../errors";
import { projectPaperPresentation } from "../papers/paper-presentation";
import {
	createPaperFavoriteRepository,
	type PaperFavoriteCursor,
} from "./repository";

export class PaperNotFoundError extends NotFoundError {
	constructor(arxivId: string) {
		super(`Paper ${arxivId} was not found`);
		this.name = "PaperNotFoundError";
	}
}

export class InvalidPaperFavoriteCursorError extends InvalidInputError {
	constructor() {
		super("Invalid paper favorites cursor");
		this.name = "InvalidPaperFavoriteCursorError";
	}
}

const d1TimestampSchema = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
	.refine((value) => {
		const date = new Date(`${value.replace(" ", "T")}Z`);
		return (
			!Number.isNaN(date.getTime()) &&
			date.toISOString().slice(0, 19).replace("T", " ") === value
		);
	});

const paperFavoriteCursorSchema = z
	.object({
		v: z.literal(1),
		createdAt: d1TimestampSchema,
		id: z
			.string()
			.regex(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
			),
	})
	.strict();

function encodeCursor(cursor: PaperFavoriteCursor): string {
	return btoa(JSON.stringify({ v: 1, ...cursor }))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");
}

function decodeCursor(cursor: string): PaperFavoriteCursor {
	try {
		if (!/^[A-Za-z0-9_-]+$/.test(cursor) || cursor.length % 4 === 1) {
			throw new InvalidPaperFavoriteCursorError();
		}
		const base64 = cursor.replaceAll("-", "+").replaceAll("_", "/");
		const parsed = paperFavoriteCursorSchema.parse(JSON.parse(atob(base64)));

		return { createdAt: parsed.createdAt, id: parsed.id };
	} catch (error) {
		if (error instanceof InvalidPaperFavoriteCursorError) throw error;
		throw new InvalidPaperFavoriteCursorError();
	}
}

function toIsoDate(value: string): string {
	const date = new Date(
		value.includes("T") ? value : `${value.replace(" ", "T")}Z`,
	);
	return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export function createPaperFavoriteService(database: DatabaseContext) {
	const favorites = createPaperFavoriteRepository(database);

	return {
		async listFavorites(
			appUserId: string,
			input: PaperFavoritesListInput,
		): Promise<PaperFavoritesListOutput> {
			const page = await favorites.listFavorites(
				appUserId,
				input.limit,
				input.cursor ? decodeCursor(input.cursor) : undefined,
			);

			return {
				items: page.items.map(({ aiSummary, ...paper }) => ({
					...paper,
					...projectPaperPresentation({ ...paper, aiSummary }),
					savedAt: toIsoDate(paper.savedAt),
				})),
				nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
			};
		},

		async addFavorite(appUserId: string, arxivId: string): Promise<void> {
			const paper = await favorites.findPaperByArxivId(arxivId);
			if (!paper) throw new PaperNotFoundError(arxivId);

			await favorites.addFavorite(appUserId, paper.id);
		},

		async removeFavorite(appUserId: string, arxivId: string): Promise<void> {
			await favorites.removeFavorite(appUserId, arxivId);
		},

		async clearFavorites(appUserId: string): Promise<void> {
			await favorites.clearFavorites(appUserId);
		},
	};
}
