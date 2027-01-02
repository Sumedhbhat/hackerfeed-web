import { fake, Skeleton } from "@autoskeleton/react";
import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import type { SavedPaper } from "@hackerfeed/entity-state/paper-favorites";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { TextLink } from "@hackerfeed/ui/atoms/Link";
import { LiveStatus } from "@hackerfeed/ui/atoms/LiveStatus";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { PaperList } from "@hackerfeed/ui/atoms/PaperList";
import { ReadingList } from "@hackerfeed/ui/atoms/ReadingList";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { TabPanel, Tabs } from "@hackerfeed/ui/atoms/Tabs";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { useShowToast } from "@hackerfeed/ui/atoms/Toast";
import { ConfirmButton } from "@hackerfeed/ui/molecules/ConfirmButton";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { SearchField } from "@hackerfeed/ui/molecules/SearchField";
import { SortToolbar } from "@hackerfeed/ui/molecules/SortToolbar";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FavoritesTabs } from "#/components/organisms/favorites/FavoritesTabs";
import { PaperRow } from "#/components/organisms/papers/PaperRow";
import { StoryCard } from "#/components/organisms/story/StoryCard";
import { useFavorites } from "#/hooks/useFavorites";
import { usePaperFavorites } from "#/hooks/usePaperFavorites";
import { useRestoreReturnFocus } from "#/hooks/useRestoreReturnFocus";
import { useResultCountAnnouncement } from "#/hooks/useResultCountAnnouncement";
import { useViewActivity } from "#/hooks/useViewActivity";
import { focusFirstIn, focusIsLost } from "#/lib/a11y/focus";
import { PAPER_PLACEHOLDERS } from "#/lib/papers/placeholders";
import { matchesFilters } from "#/lib/papers/presentation";
import type { FavoritesType } from "#/routes/favorites";

type SortOrder = "newest" | "oldest" | "score";

const TYPES = ["stories", "papers"] as const;

const SAVED_PAPER_PLACEHOLDERS: SavedPaper[] = PAPER_PLACEHOLDERS.map(
	(paper) => ({ ...paper, savedAt: fake.date() }),
);

type FavoritesPageProps = {
	activeType?: FavoritesType;
	onTypeChange?: (type: FavoritesType) => void;
};

export function FavoritesPage({
	activeType: requestedType,
	onTypeChange = () => undefined,
}: FavoritesPageProps) {
	const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
	const [query, setQuery] = useState("");
	const stories = useFavorites();
	const papers = usePaperFavorites();
	// With no saved stories, show Papers while they load or fail, so the reader
	// sees "loading" or the error rather than a premature "nothing saved".
	const autoType: FavoritesType =
		stories.count === 0 &&
		(papers.count > 0 || papers.isLoading || Boolean(papers.error))
			? "papers"
			: "stories";
	// Once the automatic choice has found something, keep it: unsaving the last
	// story must not flip the page to Papers under the reader's focus.
	const settledTypeRef = useRef<FavoritesType | null>(null);
	if (
		!settledTypeRef.current &&
		(autoType === "stories" ? stories.count : papers.count) > 0
	) {
		settledTypeRef.current = autoType;
	}
	const activeType: FavoritesType =
		requestedType ?? settledTypeRef.current ?? autoType;
	const { recordPaperView } = useViewActivity();
	const isStories = activeType === "stories";
	const loadingPapers = !isStories && papers.isLoading;
	const activeCount = isStories ? stories.count : papers.count;
	const sortedStories = useMemo(() => {
		const all = stories.getFavorites();
		return [...all].sort((a, b) => {
			if (sortOrder === "newest") return 0;
			if (sortOrder === "oldest") return all.indexOf(b) - all.indexOf(a);
			return (b.score ?? 0) - (a.score ?? 0);
		});
	}, [sortOrder, stories]);
	const sortedPapers = useMemo(() => {
		const all = [...papers.savedPapers];
		if (sortOrder === "oldest") return all.reverse();
		if (sortOrder === "score") return all.sort((a, b) => b.upvotes - a.upvotes);
		return all;
	}, [papers.savedPapers, sortOrder]);

	const needle = query.trim().toLocaleLowerCase();
	const visibleStories = needle
		? sortedStories.filter((story) =>
				[story.title, story.url, story.by]
					.join(" ")
					.toLocaleLowerCase()
					.includes(needle),
			)
		: sortedStories;
	const visiblePapers = needle
		? sortedPapers.filter((paper) => matchesFilters(paper, needle))
		: sortedPapers;
	const visibleCount = isStories ? visibleStories.length : visiblePapers.length;
	const restoredTitleRef = useRef<string | null>(null);
	useRemovalToast(stories.getFavorites(), papers.savedPapers, (removed) => {
		if (removed.kind === "story") stories.toggleFavorite(removed.item);
		else papers.toggleFavorite(removed.item);
		restoredTitleRef.current = removed.item.title;
	});
	// A restored row comes back once its save completes (papers go through the
	// server), so focus its Saved button when it reappears.
	useEffect(() => {
		const title = restoredTitleRef.current;
		if (!title) return;
		const button = [
			...document.querySelectorAll<HTMLElement>("button[aria-label]"),
		].find(
			(element) => element.getAttribute("aria-label") === `Saved ${title}`,
		);
		if (!button) return;
		restoredTitleRef.current = null;
		button.focus();
	});
	useRestoreReturnFocus(activeCount > 0);
	const searchResult = useResultCountAnnouncement(
		loadingPapers ? undefined : visibleCount,
		isStories
			? ["saved story", "saved stories"]
			: ["saved paper", "saved papers"],
		needle,
	);

	function clearAll() {
		if (isStories) stories.clearAllFavorites();
		else papers.clearAll();
	}

	const browseLabel = `Browse ${isStories ? "stories" : "papers"}`;

	return (
		<PageContainer>
			<LiveStatus message={searchResult} />
			<Tabs value={activeType} onValueChange={onTypeChange}>
				<Stack gap="lg">
					<PageHeader title="Saved">
						<FavoritesTabs />
					</PageHeader>

					{TYPES.map((type) => (
						<TabPanel key={type} value={type}>
							{!isStories &&
							!loadingPapers &&
							papers.error &&
							activeCount === 0 ? (
								<InlineNotice
									role="alert"
									message="Could not load saved favorites."
									action={
										<Button variant="secondary" onClick={papers.refresh}>
											<Icon icon={RefreshCw} /> Refresh saved favorites
										</Button>
									}
								/>
							) : !loadingPapers && activeCount === 0 ? (
								<EmptyState
									title={`No saved ${isStories ? "stories" : "papers"} yet`}
									headingSize="section"
									description={`${browseLabel} and press Save on anything you want to keep.`}
									action={
										<TextLink to={isStories ? "/" : "/papers"} variant="accent">
											{browseLabel} <Icon icon={ArrowRight} />
										</TextLink>
									}
								/>
							) : (
								<Skeleton
									data={loadingPapers ? undefined : visiblePapers}
									placeholder={SAVED_PAPER_PLACEHOLDERS}
									label="Loading saved papers"
								>
									{(shownPapers, loading) => (
										<Stack gap="md">
											<SearchField
												value={query}
												onChange={setQuery}
												label={`Search saved ${isStories ? "stories" : "papers"}`}
												placeholder={
													isStories
														? "Search saved stories"
														: "Search saved papers"
												}
											/>
											<SortToolbar
												options={[
													{ value: "newest", label: "Newest" },
													{ value: "oldest", label: "Oldest" },
													{
														value: "score",
														label: isStories ? "Top score" : "Upvotes",
													},
												]}
												value={sortOrder}
												onChange={setSortOrder}
												action={
													<ConfirmButton
														title={`Clear all ${isStories ? "saved stories" : "saved papers"}?`}
														description="This cannot be undone."
														confirmLabel="Clear"
														onConfirm={clearAll}
														disabled={!isStories && !papers.canClear}
													>
														{!isStories && papers.isClearPending
															? "Clearing..."
															: `Clear ${isStories ? "stories" : "papers"}`}
													</ConfirmButton>
												}
											/>
											{papers.error && !isStories ? (
												<InlineNotice
													message={papers.error}
													action={
														<Button
															variant="icon"
															onClick={papers.refresh}
															aria-label="Refresh saved favorites"
															title="Refresh saved favorites"
														>
															<Icon icon={RefreshCw} />
														</Button>
													}
												/>
											) : null}
											{!loading && visibleCount === 0 ? (
												<Text tone="soft">
													No saved {isStories ? "stories" : "papers"} match “
													{query.trim()}”.
												</Text>
											) : isStories ? (
												<ReadingList id="saved-list" aria-label="Saved stories">
													{visibleStories.map((story) => (
														<StoryCard
															key={story.id}
															story={story}
															markSaved={false}
														/>
													))}
												</ReadingList>
											) : (
												<PaperList id="saved-list" aria-label="Saved papers">
													{shownPapers.map((paper) => (
														<PaperRow
															key={paper.arxivId}
															paper={paper}
															markSaved={false}
															canFavorite={papers.canFavorite}
															isFavorited={papers.isFavorited(paper.arxivId)}
															isPending={
																papers.isPending(paper.arxivId) ||
																papers.isClearPending
															}
															onToggleFavorite={() =>
																papers.toggleFavorite(paper)
															}
															onView={(action) =>
																recordPaperView(paper.arxivId, action)
															}
														/>
													))}
												</PaperList>
											)}
										</Stack>
									)}
								</Skeleton>
							)}
						</TabPanel>
					))}
				</Stack>
			</Tabs>
		</PageContainer>
	);
}

type Removed =
	| { kind: "story"; item: HackerNewsStoryRecord }
	| { kind: "paper"; item: SavedPaper };

/**
 * Unsaving removes the row, and the focused Save button with it: show a toast
 * (announced, with Undo for a single item) and put focus on the row that took
 * its place, or on the empty state's link when nothing is left.
 */
function useRemovalToast(
	stories: HackerNewsStoryRecord[],
	papers: SavedPaper[],
	onUndo: (removed: Removed) => void,
) {
	const showToast = useShowToast();
	const previousRef = useRef({ stories, papers });
	const focusedRowRef = useRef(0);
	const onUndoRef = useRef(onUndo);
	onUndoRef.current = onUndo;

	useEffect(() => {
		const onFocusIn = (event: FocusEvent) => {
			const list = document.getElementById("saved-list");
			const row = (event.target as Element | null)?.closest("#saved-list > li");
			if (list && row) focusedRowRef.current = [...list.children].indexOf(row);
		};
		document.addEventListener("focusin", onFocusIn);
		return () => document.removeEventListener("focusin", onFocusIn);
	}, []);

	useEffect(() => {
		const previous = previousRef.current;
		previousRef.current = { stories, papers };
		const removedStories = previous.stories.filter(
			(story) => !stories.some((kept) => kept.id === story.id),
		);
		const removedPapers = previous.papers.filter(
			(paper) => !papers.some((kept) => kept.arxivId === paper.arxivId),
		);
		const removedCount = removedStories.length + removedPapers.length;
		if (removedCount === 0) return;

		const left = removedStories.length > 0 ? stories.length : papers.length;
		const description =
			left === 0 ? "Nothing saved here now." : `${left} left.`;
		const single: Removed | null =
			removedCount !== 1
				? null
				: removedStories[0]
					? { kind: "story", item: removedStories[0] }
					: { kind: "paper", item: removedPapers[0] };
		showToast(
			single
				? {
						title: `Removed “${single.item.title}” from Saved`,
						description,
						timeout: 10_000,
						action: { label: "Undo", onClick: () => onUndoRef.current(single) },
					}
				: { title: `Removed ${removedCount} from Saved`, description },
		);

		requestAnimationFrame(() => {
			if (!focusIsLost()) return;
			const rows = document.getElementById("saved-list")?.children;
			if (rows?.length) {
				focusFirstIn(rows[Math.min(focusedRowRef.current, rows.length - 1)]);
			} else {
				focusFirstIn(document.querySelector('[role="tabpanel"]:not([hidden])'));
			}
		});
	}, [stories, papers, showToast]);
}
