import { describe, expect, test } from "vitest";
import { projectPaperPresentation } from "./paper-presentation";

const stored = {
	aiSummary: null,
	arxivId: "2607.00001",
	authors: ["Ada Lovelace"],
	githubRepo: null,
	keywords: ["agents"],
	paperPublishedAt: "2026-07-01T00:00:00.000Z",
	projectPage: null,
	summary: "Original abstract",
	title: "Paper",
	upvotes: 1,
};

describe("how a paper is presented", () => {
	test("shows the AI summary first and keeps the abstract", () => {
		expect(
			projectPaperPresentation({
				...stored,
				aiSummary: "AI summary",
				githubRepo: "https://github.com/example/repo",
				projectPage: "https://example.com/project",
			}),
		).toMatchObject({
			abstract: "Original abstract",
			githubRepo: "https://github.com/example/repo",
			paperUrl: "https://arxiv.org/abs/2607.00001",
			projectPage: "https://example.com/project",
			summary: "AI summary",
		});
	});

	test("uses the abstract as the summary when there is no distinct AI summary", () => {
		for (const aiSummary of [null, "Original abstract"]) {
			expect(
				projectPaperPresentation({
					...stored,
					aiSummary,
				}),
			).toMatchObject({ abstract: null, summary: "Original abstract" });
		}
	});

	test.each([
		["missing", null],
		["malformed", "not a URL"],
		["HTTP", "http://example.com/project"],
		["active content", "javascript:alert(1)"],
	])("drops %s optional links", (_, value) => {
		expect(
			projectPaperPresentation({
				...stored,
				githubRepo: value,
				projectPage: value,
			}),
		).toMatchObject({ githubRepo: null, projectPage: null });
	});
});
