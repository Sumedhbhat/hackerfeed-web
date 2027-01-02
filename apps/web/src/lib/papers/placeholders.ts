import { fake } from "@autoskeleton/react";
import type { PaperPresentation } from "#/lib/papers/presentation";

export const PAPER_PLACEHOLDERS: PaperPresentation[] = fake.list(3, (i) => ({
	abstract: null,
	arxivId: fake.id(i),
	authors: [fake.name(i), fake.name(i + 1)],
	githubRepo: null,
	keywords: [],
	paperPublishedAt: fake.date(),
	paperUrl: "https://arxiv.org/",
	projectPage: null,
	summary: fake.sentence(36 + i * 4, i),
	title: fake.sentence(9, i),
	upvotes: 88,
}));
