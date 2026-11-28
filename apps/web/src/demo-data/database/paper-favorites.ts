import type { hfPapers, paperFavorites } from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { demoUser } from "./app-users";
import { paperRows } from "./papers";

type PaperFavorite = typeof paperFavorites.$inferSelect;

export const paperFavorite = (
	paper: typeof hfPapers.$inferSelect,
	fields: Pick<PaperFavorite, "id" | "createdAt"> & Partial<PaperFavorite>,
): PaperFavorite => ({
	appUserId: demoUser.id,
	paperId: paper.id,
	...fields,
});

// UUIDs like every row the API writes, which its page cursors require.
const PAPER_FAVORITE_IDS = [
	"6f1d2c3e-8a4b-4c5d-9e6f-7a8b9c0d1e2f",
	"a2b3c4d5-e6f7-4a8b-9c0d-1e2f3a4b5c6d",
];

export const paperFavoriteRows: PaperFavorite[] = paperRows
	.slice(0, 2)
	.map((paper, index) =>
		paperFavorite(paper, {
			id: PAPER_FAVORITE_IDS[index],
			createdAt: sqliteAt(`1${index}:45:00`),
		}),
	);
