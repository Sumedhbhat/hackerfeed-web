import { fake, Skeleton } from "@autoskeleton/react";
import type {
	HackerNewsCommentRecord,
	HackerNewsStoryRecord,
} from "@hackerfeed/entity-state/hacker-news";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { Icon } from "@hackerfeed/ui/atoms/Icon";
import { ExternalLink } from "@hackerfeed/ui/atoms/Link";
import { LiveStatus } from "@hackerfeed/ui/atoms/LiveStatus";
import { PageContainer } from "@hackerfeed/ui/atoms/PageContainer";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { ThreadList } from "@hackerfeed/ui/atoms/ThreadItem";
import { BackLink } from "@hackerfeed/ui/molecules/BackLink";
import { notFound } from "@tanstack/react-router";
import {
	ArrowLeft,
	ArrowUpRight,
	ChevronsDownUp,
	ChevronsUpDown,
} from "lucide-react";
import { Suspense, useState } from "react";
import { Comment } from "#/components/organisms/story/Comment";
import { StoryArticle } from "#/components/organisms/story/StoryArticle";
import { useRestoreReturnFocus } from "#/hooks/useRestoreReturnFocus";
import { useStoryPage } from "#/hooks/useStoryPage";
import {
	type ThreadExpansion,
	ThreadExpansionProvider,
} from "#/hooks/useThreadExpansion";
import { goBackIfReturningTo } from "#/lib/a11y/return-focus";
import { getDiscussionUrl } from "#/lib/hacker-news/display";
import { pageTitle } from "#/lib/page-title";

type StoryPageProps = {
	storyId: number;
};

const COMMENT_PLACEHOLDERS: HackerNewsCommentRecord[] = fake.list(3, (i) => ({
	id: fake.id(i, "number"),
	by: fake.text(8, i),
	text: fake.sentence(18 + i * 11, i),
	time: null,
	kids: i === 0 ? [fake.id(3, "number")] : [],
	parent: 0,
	type: "comment",
	deleted: false,
	dead: false,
}));

const STORY_PAGE_PLACEHOLDER = {
	story: {
		id: fake.id(0, "number"),
		by: fake.text(8),
		descendants: 88,
		kids: COMMENT_PLACEHOLDERS.map((comment) => comment.id),
		score: 888,
		text: null,
		time: null,
		title: fake.sentence(9),
		type: "story",
		url: "https://example.com/",
	} satisfies HackerNewsStoryRecord,
	comments: COMMENT_PLACEHOLDERS,
};

/** Story detail screen: the story header card followed by its comment thread. */
export function StoryPage({ storyId }: StoryPageProps) {
	return (
		<Suspense fallback={<StoryPagePending />}>
			<StoryContent storyId={storyId} />
		</Suspense>
	);
}

export function StoryPagePending() {
	return (
		<>
			<title>{pageTitle("Loading story")}</title>
			<Skeleton placeholder={STORY_PAGE_PLACEHOLDER} label="Loading story">
				{({ story, comments }) => (
					<StoryView story={story} comments={comments} />
				)}
			</Skeleton>
		</>
	);
}

function StoryContent({ storyId }: StoryPageProps) {
	const { story, commentQueries } = useStoryPage(storyId);
	useRestoreReturnFocus(Boolean(story));

	if (!story) throw notFound();

	return (
		<>
			<title>{pageTitle(story.title)}</title>
			<StoryView
				story={story}
				comments={commentQueries.flatMap((q) => (q.data ? [q.data] : []))}
			/>
		</>
	);
}

function StoryView({
	story,
	comments,
}: {
	story: HackerNewsStoryRecord;
	comments: HackerNewsCommentRecord[];
}) {
	const [expansion, setExpansion] = useState<ThreadExpansion>({
		mode: null,
		revision: 0,
	});
	const allExpanded = expansion.mode === "expand";
	const hasReplies = comments.some((comment) => comment.kids.length > 0);

	return (
		<PageContainer>
			<BackLink
				onClick={(event) => {
					if (goBackIfReturningTo("/")) event.preventDefault();
				}}
				label={
					<>
						<Icon icon={ArrowLeft} /> Stories
					</>
				}
			/>

			<Stack gap="xl" measure>
				<StoryArticle story={story} />

				<Stack as="section" gap="lg">
					<Row justify="between" align="center" wrap>
						<Heading level={2} size="section">
							{story.descendants != null
								? `${story.descendants} comments`
								: "Discussion"}
						</Heading>
						<Row gap="sm" align="center" wrap>
							{hasReplies ? (
								<Button
									variant="ghost"
									onClick={() =>
										setExpansion((current) => ({
											mode: current.mode === "expand" ? "collapse" : "expand",
											revision: current.revision + 1,
										}))
									}
								>
									<Icon icon={allExpanded ? ChevronsDownUp : ChevronsUpDown} />
									{allExpanded ? "Collapse all replies" : "Expand all replies"}
								</Button>
							) : null}
							<ExternalLink href={getDiscussionUrl(story.id)} variant="accent">
								View on HN <Icon icon={ArrowUpRight} size={14} />
							</ExternalLink>
						</Row>
					</Row>
					<LiveStatus
						message={
							expansion.mode === "expand"
								? "All replies expanded."
								: expansion.mode === "collapse"
									? "All replies collapsed."
									: ""
						}
					/>

					{story.kids.length === 0 ? (
						<Text tone="soft">No comments yet.</Text>
					) : (
						<ThreadExpansionProvider value={expansion}>
							<ThreadList divided aria-label="Comments">
								{comments.map((comment) => (
									<Comment key={comment.id} comment={comment} depth={0} />
								))}
							</ThreadList>
						</ThreadExpansionProvider>
					)}
				</Stack>
			</Stack>
		</PageContainer>
	);
}
