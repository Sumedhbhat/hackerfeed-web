import type { hfAuthors } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";

export type Author = typeof hfAuthors.$inferSelect;

const names = [...new Set(dailyPapers.flatMap((paper) => paper.authors))];

/** Names that slug alike ("Wei Wang", "Wei-Wang") get numbered IDs. */
const ids = new Map<string, string>();
const taken = new Set<string>();
for (const name of names) {
	const slug = `demo-author-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
	let id = slug;
	for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
	taken.add(id);
	ids.set(name, id);
}

/** Authors are keyed by name in the demo; papers keep only names. */
export const authorId = (name: string) => {
	const id = ids.get(name);
	if (!id) throw new Error(`No demo author named ${name}`);
	return id;
};

export const createFrom = (
	name: string,
	fields: Partial<Author> = {},
): Author => ({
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
	...fields,
});

export const rows: Author[] = names.map((name) => createFrom(name));
