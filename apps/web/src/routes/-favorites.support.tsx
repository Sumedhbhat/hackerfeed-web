import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import { cleanup } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, vi } from "vitest";
import { FavoritesPage } from "#/components/pages/FavoritesPage";
import { clearAllFavorites } from "#/lib/favorites-store";
import type { FavoritesType } from "#/routes/favorites";

export const authMock = {
	isLoading: false,
	user: null as { id: string } | null,
};

export const apiMock = {
	add: vi.fn(),
	clear: vi.fn(),
	list: vi.fn(),
	remove: vi.fn(),
	paperAdd: vi.fn(),
	paperClear: vi.fn(),
	paperList: vi.fn(),
	paperRemove: vi.fn(),
};

export function makeStory(
	overrides: Partial<HackerNewsStoryRecord> = {},
): HackerNewsStoryRecord {
	return {
		by: "author42",
		descendants: 17,
		id: 12345,
		kids: [],
		score: 210,
		text: null,
		time: Math.floor(Date.now() / 1000) - 3600,
		title: "A Test Story Title",
		type: "story",
		url: "https://example.com/test-article",
		...overrides,
	};
}
export function savedPaper(overrides: Partial<SavedPaper> = {}): SavedPaper {
	return {
		abstract: null,
		arxivId: "2607.00001",
		authors: ["Ada Lovelace"],
		githubRepo: "https://github.com/example/paper",
		keywords: ["reasoning"],
		paperPublishedAt: "2026-07-10T10:00:00.000Z",
		paperUrl: "https://huggingface.co/papers/2607.00001",
		projectPage: "https://example.com/project",
		savedAt: "2026-07-11T00:00:00.000Z",
		summary: "Canonical summary",
		title: "Saved Reasoning Paper",
		upvotes: 42,
		...overrides,
	};
}

// Mirrors the route: no type in the URL until a tab is chosen.
export function RoutedFavorites() {
	const [type, setType] = useState<FavoritesType | undefined>();
	return <FavoritesPage activeType={type} onTypeChange={setType} />;
}

export function UrlDrivenFavorites({
	onTypeChange,
}: {
	onTypeChange: (type: FavoritesType) => void;
}) {
	const [type, setType] = useState<FavoritesType>("stories");
	return (
		<FavoritesPage
			activeType={type}
			onTypeChange={(next) => {
				onTypeChange(next);
				setType(next);
			}}
		/>
	);
}

export function setUpFavoritesTest() {
	beforeEach(() => {
		authMock.isLoading = false;
		authMock.user = null;
		apiMock.add.mockResolvedValue(undefined);
		apiMock.clear.mockResolvedValue(undefined);
		apiMock.list.mockResolvedValue([]);
		apiMock.remove.mockResolvedValue(undefined);
		apiMock.paperClear.mockResolvedValue(undefined);
		apiMock.paperList.mockResolvedValue({ items: [], nextCursor: null });
		apiMock.paperRemove.mockResolvedValue(undefined);
		localStorage.clear();
		clearAllFavorites();
		vi.clearAllMocks();
	});

	afterEach(() => {
		cleanup();
		authMock.isLoading = false;
		authMock.user = null;
		localStorage.clear();
		clearAllFavorites();
	});
}
