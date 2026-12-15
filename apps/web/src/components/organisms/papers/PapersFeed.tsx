import { fake, Skeleton } from "@autoskeleton/react";
import type { PaperEdition } from "@hackerfeed/entity-state/papers";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { LiveStatus } from "@hackerfeed/ui/atoms/LiveStatus";
import { PaperList } from "@hackerfeed/ui/atoms/PaperList";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { LoadMoreButton } from "@hackerfeed/ui/molecules/LoadMoreButton";
import { PageHeader } from "@hackerfeed/ui/molecules/PageHeader";
import { PaperEditionToolbar } from "@hackerfeed/ui/molecules/PaperEditionToolbar";
import { PaperFeedMessage } from "@hackerfeed/ui/molecules/PaperFeedMessage";
import { PaperPageShell } from "@hackerfeed/ui/molecules/PaperPageShell";
import { PaperTopicNav } from "@hackerfeed/ui/molecules/PaperTopicNav";
import { RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { useLoadMoreFocus } from "#/hooks/useLoadMoreFocus";
import { usePaperEdition } from "#/hooks/usePaperEdition";
import { usePaperFavorites } from "#/hooks/usePaperFavorites";
import { useResultCountAnnouncement } from "#/hooks/useResultCountAnnouncement";
import { useViewActivity } from "#/hooks/useViewActivity";
import { formatEditionDate } from "#/lib/dates/edition";
import { matchesFilters } from "#/lib/papers/presentation";
import { PaperRow } from "./PaperRow";

export type PaperFilters = {
	date?: string;
	query?: string;
	topic?: string;
};

type PapersFeedProps = {
	edition: PaperEdition | undefined;
	filters: PaperFilters;
	onFiltersChange: (filters: PaperFilters) => void;
};

const INITIAL_PAPER_COUNT = 10;

const EDITION_PLACEHOLDER: PaperEdition = {
	editionDate: null,
	papers: fake.list(3, (i) => ({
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
		entryPublishedAt: fake.date(),
		rank: i + 1,
	})),
	popularKeywords: fake.list(6, (i) => ({
		keyword: fake.text(8, i),
		paperCount: 8,
		totalUpvotes: 88,
	})),
};

export function PapersFeed({
	edition,
	filters,
	onFiltersChange,
}: PapersFeedProps) {
	// The undated edition is the latest one (cached once /papers has loaded).
	const latestDate = usePaperEdition().data?.editionDate;
	const selectedDate = filters.date ?? edition?.editionDate ?? "";

	return (
		<PaperPageShell>
			<PageHeader
				title="Papers"
				description="The day’s most discussed research papers."
			/>
			<PaperEditionToolbar
				query={filters.query ?? ""}
				date={selectedDate}
				latestDate={latestDate ?? undefined}
				canGoNext={Boolean(
					latestDate && selectedDate && selectedDate < latestDate,
				)}
				onQueryChange={(value) =>
					onFiltersChange({ ...filters, query: value || undefined })
				}
				onDateChange={(value) =>
					onFiltersChange({
						...filters,
						date: value || undefined,
						topic: undefined,
					})
				}
			/>
			<Skeleton
				data={edition}
				placeholder={EDITION_PLACEHOLDER}
				label="Loading papers"
			>
				{(shown, loading) => (
					<PaperResults
						edition={shown}
						loading={loading}
						filters={filters}
						onFiltersChange={onFiltersChange}
						latestDate={latestDate}
						selectedDate={selectedDate}
					/>
				)}
			</Skeleton>
		</PaperPageShell>
	);
}

function PaperResults({
	edition,
	loading,
	filters,
	onFiltersChange,
	latestDate,
	selectedDate,
}: {
	edition: PaperEdition;
	loading: boolean;
	filters: PaperFilters;
	onFiltersChange: (filters: PaperFilters) => void;
	latestDate: string | null | undefined;
	selectedDate: string;
}) {
	const favorites = usePaperFavorites();
	const { recordPaperView } = useViewActivity();
	const [visibleCount, setVisibleCount] = useState(INITIAL_PAPER_COUNT);
	const query = filters.query?.trim() ?? "";
	const filteredPapers = useMemo(
		() =>
			loading
				? edition.papers
				: edition.papers.filter((paper) =>
						matchesFilters(paper, query, filters.topic),
					),
		[edition.papers, filters.topic, query, loading],
	);
	const visiblePapers = filteredPapers.slice(0, visibleCount);
	const withFocus = useLoadMoreFocus("papers-list", visiblePapers.length);
	const hasPapers = edition.papers.length > 0;
	const hasActiveFilters = Boolean(query || filters.topic);
	const emptyMessage = hasPapers
		? "No papers match these filters."
		: filters.date
			? `No papers for ${formatEditionDate(filters.date)}.${
					latestDate && latestDate !== filters.date
						? ` The latest edition is ${formatEditionDate(latestDate)}.`
						: ""
				}`
			: selectedDate
				? "No papers are available for this edition."
				: "No paper editions have been ingested yet.";
	const resultCount = useResultCountAnnouncement(
		loading ? undefined : filteredPapers.length,
		["paper", "papers"],
		`${query}|${filters.topic ?? ""}|${filters.date ?? ""}`,
		emptyMessage,
	);

	return (
		<>
			<LiveStatus message={resultCount} />
			<PaperTopicNav
				totalCount={edition.papers.length}
				topics={edition.popularKeywords.slice(0, 8)}
				selected={filters.topic}
				onSelect={(topic) => onFiltersChange({ ...filters, topic })}
			/>
			{favorites.error ? (
				<InlineNotice
					message={favorites.error}
					action={
						<Button
							variant="icon"
							onClick={favorites.refresh}
							aria-label="Refresh saved favorites"
							title="Refresh saved favorites"
						>
							<Icon icon={RefreshCw} />
						</Button>
					}
				/>
			) : null}

			{visiblePapers.length > 0 ? (
				<>
					<PaperList id="papers-list" aria-label="Papers">
						{visiblePapers.map((paper) => (
							<PaperRow
								canFavorite={favorites.canFavorite}
								isFavorited={favorites.isFavorited(paper.arxivId)}
								isPending={favorites.isPending(paper.arxivId)}
								key={paper.arxivId}
								onToggleFavorite={() => favorites.toggleFavorite(paper)}
								onView={(action) => recordPaperView(paper.arxivId, action)}
								paper={paper}
							/>
						))}
					</PaperList>
					{visibleCount < filteredPapers.length ? (
						<LoadMoreButton
							label="Load more papers"
							onClick={withFocus(() =>
								setVisibleCount((count) => count + INITIAL_PAPER_COUNT),
							)}
						/>
					) : null}
				</>
			) : (
				<PaperFeedMessage message={emptyMessage}>
					{hasPapers && hasActiveFilters ? (
						<Button
							variant="secondary"
							onClick={() => onFiltersChange({ date: filters.date })}
						>
							Clear search and topic
						</Button>
					) : null}
					{!hasPapers && filters.date ? (
						<Button
							variant="secondary"
							onClick={() => onFiltersChange({ ...filters, date: undefined })}
						>
							View latest edition
						</Button>
					) : null}
				</PaperFeedMessage>
			)}
		</>
	);
}
