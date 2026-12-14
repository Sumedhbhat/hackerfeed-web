import { StoryPageSkeleton } from "@hackerfeed/ui/molecules/StoryPageSkeleton";
import { createFileRoute } from "@tanstack/react-router";
import { StoryErrorPage } from "#/components/pages/StoryErrorPage";
import { StoryNotFoundPage } from "#/components/pages/StoryNotFoundPage";
import { StoryPage } from "#/components/pages/StoryPage";

export const Route = createFileRoute("/story/$storyId")({
	params: {
		parse: (raw) => ({ storyId: Number(raw.storyId) }),
		stringify: (params) => ({ storyId: String(params.storyId) }),
	},
	component: StoryRoute,
	pendingComponent: StoryPageSkeleton,
	pendingMs: 0,
	pendingMinMs: 0,
	errorComponent: StoryErrorPage,
	notFoundComponent: StoryNotFoundPage,
});

function StoryRoute() {
	const { storyId } = Route.useParams();
	return <StoryPage storyId={storyId} />;
}
