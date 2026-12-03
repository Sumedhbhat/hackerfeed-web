import { describe, expect, test } from "vitest";
import { projectPaperPresentation } from "./paper-presentation";

describe("how a paper is presented", () => {
	test("shows the AI summary first and keeps the abstract", () => {
		expect(
			projectPaperPresentation({
				aiSummary: "AI summary",
				arxivId: "2607.00001",
				githubRepo: "https://github.com/example/repo",
				projectPage: "https://example.com/project",
				summary: "Original abstract",
			}),
		).toEqual({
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
					aiSummary,
					arxivId: "2607.00001",
					githubRepo: null,
					projectPage: null,
					summary: "Original abstract",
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
				aiSummary: null,
				arxivId: "2607.00001",
				githubRepo: value,
				projectPage: value,
				summary: "Original abstract",
			}),
		).toMatchObject({ githubRepo: null, projectPage: null });
	});
});
