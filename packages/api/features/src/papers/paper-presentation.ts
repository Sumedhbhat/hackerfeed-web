type StoredPaper = {
	aiSummary: string | null;
	arxivId: string;
	authors: string[];
	githubRepo: string | null;
	keywords: string[];
	paperPublishedAt: string;
	projectPage: string | null;
	summary: string;
	title: string;
	upvotes: number;
};

function toHttpsUrl(value: string | null): string | null {
	if (value === null || !URL.canParse(value)) return null;
	const url = new URL(value);
	return url.protocol === "https:" ? url.toString() : null;
}

export function projectPaperPresentation(paper: StoredPaper) {
	return {
		abstract:
			paper.aiSummary !== null && paper.aiSummary !== paper.summary
				? paper.summary
				: null,
		arxivId: paper.arxivId,
		authors: paper.authors,
		githubRepo: toHttpsUrl(paper.githubRepo),
		keywords: paper.keywords,
		paperPublishedAt: paper.paperPublishedAt,
		paperUrl: `https://arxiv.org/abs/${paper.arxivId}`,
		projectPage: toHttpsUrl(paper.projectPage),
		summary: paper.aiSummary ?? paper.summary,
		title: paper.title,
		upvotes: paper.upvotes,
	};
}
