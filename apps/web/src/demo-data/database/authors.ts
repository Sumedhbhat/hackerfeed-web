import type { hfAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "../entities/daily-papers";

type Author = typeof hfAuthors.$inferSelect;

const authorNames = [...new Set(dailyPapers.flatMap((paper) => paper.authors))];

/** Names that slug alike ("Wei Wang", "Wei-Wang") get numbered IDs. */
const authorIds = new Map<string, string>();
const taken = new Set<string>();
for (const name of authorNames) {
	const slug = `demo-author-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
	let id = slug;
	for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
	taken.add(id);
	authorIds.set(name, id);
}

/** Authors are keyed by name in the demo; the snapshot keeps only names. */
export const authorId = (name: string) => {
	const id = authorIds.get(name);
	if (!id) throw new Error(`No demo author named ${name}`);
	return id;
};

export const authorRows: Author[] = authorNames.map((name) => ({
	id: authorId(name),
	hfAuthorId: authorId(name),
	name,
	hidden: false,
	status: null,
	statusLastChangedAt: null,
	hfUserId: null,
	hfUsername: null,
	hfFullname: null,
	avatarUrl: null,
	...ingestedTimestamps,
}));
