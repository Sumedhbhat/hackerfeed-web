import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { EmptyState } from "@hackerfeed/ui/molecules/EmptyState";
import { StoryDeckCard } from "@hackerfeed/ui/molecules/StoryDeckCard";
import {
	SwipeDeck,
	type SwipeDeckCard,
	type SwipeDirection,
} from "@hackerfeed/ui/molecules/SwipeDeck";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useFavorites } from "#/hooks/useFavorites";
import { useFeed } from "#/hooks/useFeed";
import { useHistoryEntryState } from "#/hooks/useHistoryEntryState";
import { useStoriesLastViewed } from "#/hooks/useStoriesLastViewed";
import { useViewActivity } from "#/hooks/useViewActivity";
import {
	formatShortAge,
	formatStoryAge,
	getDiscussionUrl,
	getStoryDomain,
	getStoryTitle,
	isDiscussionPost,
	splitPostKind,
	stripHtml,
} from "#/lib/hacker-news/display";
import type { HackerNewsFeedKey } from "#/lib/hacker-news/queries";

const REFILL_BELOW = 5;

type Handled = {
	story: HackerNewsStoryRecord;
	direction: SwipeDirection;
	savedHere: boolean;
};

export function StoryDeck({ feed }: { feed: HackerNewsFeedKey }) {
	const { displayedIds, storyQueries, hasMore, loadMore } = useFeed(feed);
	const lastViewed = useStoriesLastViewed(displayedIds);
	const { ready, isFavorited, toggleFavorite } = useFavorites();
	const { recordStoryView } = useViewActivity();
	const navigate = useNavigate();
	const [handled, setHandled] = useHistoryEntryState<Handled[]>(
		`feed:${feed}:handled`,
		[],
	);

	const handledIds = new Set(handled.map((entry) => entry.story.id));
	const stories = new Map<number, HackerNewsStoryRecord>();
	for (const query of storyQueries) {
		if (query?.data) stories.set(query.data.id, query.data);
	}
	const remaining = displayedIds.filter(
		(id) => stories.has(id) && !handledIds.has(id),
	);

	const refilledAt = useRef(0);
	const needsMore = remaining.length < REFILL_BELOW && hasMore;
	useEffect(() => {
		if (!needsMore || refilledAt.current === displayedIds.length) return;
		refilledAt.current = displayedIds.length;
		loadMore();
	}, [needsMore, displayedIds.length, loadMore]);

	function withViews(story: HackerNewsStoryRecord) {
		return { ...story, lastViewedAt: lastViewed.get(story.id) ?? null };
	}

	function onSwipe(key: string, direction: SwipeDirection) {
		const story = stories.get(Number(key));
		if (!story) return;
		const saving = direction === "right" && !isFavorited(story.id);
		setHandled((current) => [
			...current,
			{ story, direction, savedHere: saving && ready },
		]);
		if (saving) {
			void toggleFavorite(withViews(story)).then((stored) => {
				if (stored) return;
				setHandled((current) =>
					current.filter((entry) => entry.story.id !== story.id),
				);
			});
		}
		if (direction !== "up") return;
		if (isDiscussionPost(story)) {
			recordStoryView(story, "discussion_opened");
			void navigate({
				to: "/story/$storyId",
				params: { storyId: story.id },
			});
		} else {
			recordStoryView(story, "read");
			window.open(
				story.url ?? getDiscussionUrl(story.id),
				"_blank",
				"noopener,noreferrer",
			);
		}
	}

	function undo() {
		const last = handled.at(-1);
		if (!last) return;
		setHandled((current) => current.slice(0, -1));
		if (last.savedHere && isFavorited(last.story.id)) {
			void toggleFavorite(withViews(last.story));
		}
	}

	const cards: SwipeDeckCard[] = remaining.map((id) => {
		const story = stories.get(id) as HackerNewsStoryRecord;
		const title = getStoryTitle(story);
		const { kind, text } = splitPostKind(title);
		const viewedAt = lastViewed.get(id);
		return {
			key: String(id),
			label: title,
			content: (
				<StoryDeckCard
					rank={displayedIds.indexOf(id) + 1}
					total={displayedIds.length}
					kind={kind ?? null}
					title={text}
					domain={getStoryDomain(story.url)}
					excerpt={stripHtml(story.text) || null}
					score={story.score ?? 0}
					comments={story.descendants ?? 0}
					age={formatShortAge(story.time)}
					by={story.by}
					saved={isFavorited(id)}
					viewed={
						viewedAt
							? formatStoryAge(Math.floor(viewedAt.getTime() / 1000))
							: null
					}
				/>
			),
		};
	});

	return (
		<SwipeDeck
			aria-label="Stories to sort. Use the arrow keys: right saves, left skips, up reads."
			cards={cards}
			onSwipe={onSwipe}
			actions={{ left: "Skip", right: "Save", up: "Read" }}
			hint="Swipe right to save, left to skip, up to read"
			undo={handled.length > 0 ? { label: "Undo", onUndo: undo } : undefined}
			empty={
				<EmptyState
					kicker="All sorted"
					title="You've been through every story."
					headingLevel={3}
					headingSize="section"
					description={`${handled.filter((h) => h.direction === "right").length} saved for later.`}
					action={
						<Button variant="secondary" onClick={() => setHandled([])}>
							Go through them again
						</Button>
					}
				/>
			}
		/>
	);
}
