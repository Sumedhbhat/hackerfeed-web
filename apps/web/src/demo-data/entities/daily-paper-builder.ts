import {
	type HuggingFaceDailyPaper,
	type HuggingFacePaperAuthor,
	type HuggingFacePaperKeyword,
	normalizeKeyword,
} from "@hackerfeed/entity-state/papers/huggingface";
import { isoAt } from "../defaults";

type Paper = HuggingFaceDailyPaper["paper"];

export type PaperFields = Pick<Paper, "arxivId" | "title" | "summary"> &
	Partial<
		Pick<Paper, "aiSummary" | "projectPage" | "githubRepo" | "organization">
	> & {
		authors?: string[];
		keywords?: string[];
	};

export const demoPaper: HuggingFaceDailyPaper = {
	rank: 1,
	entryPublishedAt: isoAt("00:00:00"),
	isAuthorParticipating: false,
	paper: {
		arxivId: "2611.00001",
		title: "A paper worth reading",
		summary: "What the paper found.",
		aiSummary: null,
		aiSummaryModel: null,
		paperPublishedAt: isoAt("00:00:00"),
		upvotes: 10,
		discussionId: "demo-discussion",
		projectPage: null,
		githubRepo: null,
		thumbnailUrl: null,
		withdrawnAt: null,
		organization: null,
		authors: [],
		keywords: [],
	},
};

/** Names that slug alike ("Wei Wang", "Wei-Wang") get numbered ids. */
const authorIds = new Map<string, string>();

const hfAuthorId = (name: string) => {
	const known = authorIds.get(name);
	if (known) return known;
	const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
	const taken = new Set(authorIds.values());
	let id = slug;
	for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
	authorIds.set(name, id);
	return id;
};

const author = (name: string, index: number): HuggingFacePaperAuthor => ({
	hfAuthorId: hfAuthorId(name),
	name,
	hidden: false,
	status: null,
	statusLastChangedAt: null,
	hfUserId: null,
	hfUsername: null,
	hfFullname: null,
	avatarUrl: null,
	position: index + 1,
});

const keyword = (
	keywordOriginal: string,
	index: number,
): HuggingFacePaperKeyword => ({
	keywordOriginal,
	keywordNormalized: normalizeKeyword(keywordOriginal),
	position: index + 1,
});

export const createFrom = ({
	authors = [],
	keywords = [],
	...fields
}: PaperFields): HuggingFaceDailyPaper => ({
	...demoPaper,
	paper: {
		...demoPaper.paper,
		...fields,
		discussionId: `demo-discussion-${fields.arxivId}`,
		authors: authors.map(author),
		keywords: keywords.map(keyword),
	},
});
