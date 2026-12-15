import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import type { PaperFeedPaper } from "@hackerfeed/entity-state/papers";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { usePaperFavorites } from "#/hooks/usePaperFavorites";

import { apiMock, authMock } from "./usePaperFavorites.mocks";

export { apiMock, authMock };

export const paper: PaperFeedPaper = {
	abstract: null,
	arxivId: "2607.00001",
	authors: ["Ada Lovelace"],
	entryPublishedAt: "2026-07-10T12:00:00.000Z",
	githubRepo: null,
	keywords: ["reasoning"],
	paperPublishedAt: "2026-07-10T10:00:00.000Z",
	paperUrl: "https://huggingface.co/papers/2607.00001",
	projectPage: null,
	rank: 1,
	summary: "Summary",
	title: "Test Paper",
	upvotes: 42,
};

export const secondPaper: PaperFeedPaper = {
	...paper,
	arxivId: "2607.00002",
	rank: 2,
	title: "Second Paper",
};

export function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<T>((resolvePromise, rejectPromise) => {
		resolve = resolvePromise;
		reject = rejectPromise;
	});
	return { promise, reject, resolve };
}

export function saved(overrides: Partial<SavedPaper> = {}): SavedPaper {
	return { ...paper, savedAt: "2026-07-11T00:00:00.000Z", ...overrides };
}

export function Probe({ second = false }: { second?: boolean }) {
	const favorites = usePaperFavorites();
	return (
		<div
			data-testid={second ? "second" : "first"}
			data-can-favorite={favorites.canFavorite}
		>
			<span>{favorites.count}</span>
			<output data-testid="items">
				{JSON.stringify(favorites.savedPapers)}
			</output>
			{favorites.error ? <Text>{favorites.error}</Text> : null}
			<Button type="button" onClick={favorites.refresh}>
				refresh
			</Button>
			<Button
				type="button"
				disabled={favorites.isPending(paper.arxivId)}
				onClick={() => favorites.toggleFavorite(paper)}
			>
				{favorites.isFavorited(paper.arxivId) ? "remove" : "add"}
			</Button>
			<Button
				disabled={!favorites.canClear}
				type="button"
				onClick={favorites.clearAll}
			>
				clear papers
			</Button>
			<Button
				type="button"
				disabled={favorites.isPending(secondPaper.arxivId)}
				onClick={() => favorites.toggleFavorite(secondPaper)}
			>
				{favorites.isFavorited(secondPaper.arxivId)
					? "remove second"
					: "add second"}
			</Button>
		</div>
	);
}

export function setUpPaperFavoritesTest() {
	beforeEach(() => {
		authMock.user = { id: `paper-user-${crypto.randomUUID()}` };
		apiMock.add.mockResolvedValue(undefined);
		apiMock.list.mockResolvedValue({ items: [], nextCursor: null });
		apiMock.remove.mockResolvedValue(undefined);
		apiMock.clear.mockResolvedValue(undefined);
	});

	afterEach(() => {
		cleanup();
		authMock.user = null;
		vi.clearAllMocks();
	});
}
