import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { validateHuggingFaceDailyPapersResponse } from "@hackerfeed/entity-state/papers/huggingface";

const HF = "https://huggingface.co/api/daily_papers";
const PAPERS = 20;
const out = (name: string) =>
	new URL(
		`${process.env.SNAPSHOT_DIR ?? "../src/demo-data/snapshot"}/${name}`,
		import.meta.url,
	);

async function json<T>(url: string): Promise<T> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	return response.json() as Promise<T>;
}

async function papers() {
	for (let daysAgo = 0; daysAgo < 7; daysAgo++) {
		const editionDate = new Date(Date.now() - daysAgo * 86_400_000)
			.toISOString()
			.slice(0, 10);
		const entries = validateHuggingFaceDailyPapersResponse(
			await json(`${HF}?date=${editionDate}&limit=100&sort=publishedAt`),
		);
		if (entries.length === 0) continue;
		const top = entries
			.sort((a, b) => b.paper.upvotes - a.paper.upvotes)
			.slice(0, PAPERS)
			.map(({ entryPublishedAt, isAuthorParticipating, paper }, index) => ({
				rank: index + 1,
				entryPublishedAt,
				isAuthorParticipating,
				arxivId: paper.arxivId,
				title: paper.title,
				summary: paper.summary,
				aiSummary: paper.aiSummary,
				paperPublishedAt: paper.paperPublishedAt,
				upvotes: paper.upvotes,
				projectPage: paper.projectPage,
				githubRepo: paper.githubRepo,
				organization: paper.organization && {
					id: paper.organization.hfOrganizationId,
					name: paper.organization.name,
					fullname: paper.organization.fullname,
				},
				authors: paper.authors
					.filter((author) => !author.hidden)
					.map((author) => author.name),
				keywords: paper.keywords.map((keyword) => keyword.keywordOriginal),
			}));
		return { fetchedAt: new Date().toISOString(), editionDate, papers: top };
	}
	throw new Error("No Hugging Face edition in the last week");
}

const hf = await papers();
const files = [out("papers.json")];
await writeFile(files[0], JSON.stringify(hf));
const format = spawnSync(
	"bunx",
	["biome", "format", "--write", ...files.map((file) => file.pathname)],
	{ encoding: "utf8" },
);
if (format.status !== 0) throw new Error(format.stderr);
console.log(`${hf.papers.length} papers for ${hf.editionDate}`);
