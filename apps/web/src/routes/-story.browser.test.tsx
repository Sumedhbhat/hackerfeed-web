import type {
	HackerNewsCommentRecord,
	HackerNewsStoryRecord,
} from "@hackerfeed/entity-state/hacker-news";
import { ui } from "@hackerfeed/ui/testing/roles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	HeadContent,
	Link,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import {
	act,
	cleanup,
	fireEvent,
	render,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteAnnouncer } from "#/components/organisms/layout/RouteAnnouncer";
import { Route as StoryRoute } from "#/routes/story.$storyId";

const title = "Show HN: A thing I built";

const story: HackerNewsStoryRecord = {
	by: "author",
	descendants: 1,
	id: 7,
	kids: [70],
	score: 10,
	text: "What I built",
	time: 1_700_000_000,
	title,
	type: "story",
	url: null,
};

const comment: HackerNewsCommentRecord = {
	by: "reader",
	dead: false,
	deleted: false,
	id: 70,
	kids: [],
	parent: 7,
	text: "Nice",
	time: 1_700_000_100,
	type: "comment",
};

const network = vi.hoisted(() => ({
	story: Promise.resolve<unknown>(null),
}));

vi.mock("#/lib/hacker-news/queries", () => ({
	storyQueryOptions: (id: number) => ({
		queryKey: ["story", id],
		queryFn: () => network.story,
	}),
	commentQueryOptions: (id: number) => ({
		queryKey: ["comment", id],
		queryFn: () => Promise.resolve(comment),
	}),
}));

vi.mock("#/components/organisms/story/StoryArticle", () => ({
	StoryArticle: ({ story }: { story: HackerNewsStoryRecord }) => (
		<h1>{story.title}</h1>
	),
}));

function renderApp(queryClient: QueryClient) {
	const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
		component: () => (
			<>
				<HeadContent />
				<RouteAnnouncer />
				<Outlet />
			</>
		),
	});
	const feedRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/",
		component: () => (
			<Link to="/story/$storyId" params={{ storyId: story.id }}>
				{title}
			</Link>
		),
	});
	const storyRoute = createRoute({
		...(StoryRoute.options as object),
		getParentRoute: () => rootRoute,
		path: "/story/$storyId",
	} as Parameters<typeof createRoute>[0]);

	const router = createRouter({
		routeTree: rootRoute.addChildren([feedRoute, storyRoute]),
		context: { queryClient },
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});

	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	return router;
}

function deferred<T>() {
	let resolve: (value: T) => void = () => undefined;
	const promise = new Promise<T>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

let queryClient: QueryClient;

beforeEach(() => {
	queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
});

afterEach(() => {
	vi.useRealTimers();
	cleanup();
	queryClient.clear();
});

const loadingStory = () =>
	ui.queryAll
		.status()
		.find((status) => status.textContent === "Loading story") ?? null;

describe("opening a story", () => {
	it("shows a loading indicator in place of the page until the story loads", async () => {
		const slowStory = deferred<HackerNewsStoryRecord>();
		network.story = slowStory.promise;
		renderApp(queryClient);

		fireEvent.click(await ui.find.link({ name: title }));

		await waitFor(() => expect(loadingStory()).not.toBeNull());
		expect(
			document.querySelector('[data-autoskeleton][aria-busy="true"]'),
		).not.toBeNull();
		expect(ui.query.link({ name: title })).toBeNull();

		slowStory.resolve(story);

		expect(await ui.find.heading({ name: title })).toBeTruthy();
		expect(loadingStory()).toBeNull();
	});

	it("replaces the page with the loading indicator as soon as the link is followed", async () => {
		network.story = deferred<HackerNewsStoryRecord>().promise;
		renderApp(queryClient);
		const link = await ui.find.link({ name: title });
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });

		await act(async () => {
			fireEvent.click(link);
		});

		expect(loadingStory()).not.toBeNull();
		expect(ui.query.link({ name: title })).toBeNull();
	});

	it("announces that the story is loading, then its title once it opens", async () => {
		const slowStory = deferred<HackerNewsStoryRecord>();
		network.story = slowStory.promise;
		renderApp(queryClient);
		const announcement = () =>
			document.querySelector('output[aria-live="polite"]')?.textContent;

		fireEvent.click(await ui.find.link({ name: title }));

		await waitFor(() =>
			expect(announcement()).toBe("Loading story · HackerFeed"),
		);

		slowStory.resolve(story);

		await waitFor(() => expect(announcement()).toBe(`${title} · HackerFeed`));
	});

	it("names the story in the page title once it opens", async () => {
		network.story = Promise.resolve(story);
		renderApp(queryClient);

		fireEvent.click(await ui.find.link({ name: title }));

		await waitFor(() => expect(document.title).toBe(`${title} · HackerFeed`));
	});

	it("tells the reader when the story does not exist", async () => {
		network.story = Promise.resolve(null);
		renderApp(queryClient);

		fireEvent.click(await ui.find.link({ name: title }));

		expect(await ui.find.heading({ name: "Story not found." })).toBeTruthy();
	});

	it("opens an already loaded story without a loading indicator", async () => {
		queryClient.setQueryData(["story", story.id], story);
		queryClient.setQueryData(["comment", comment.id], comment);
		renderApp(queryClient);
		const link = await ui.find.link({ name: title });
		let flashed = false;
		const observer = new MutationObserver(() => {
			if (loadingStory()) {
				flashed = true;
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });

		fireEvent.click(link);

		expect(await ui.find.heading({ name: title })).toBeTruthy();
		observer.disconnect();
		expect(flashed).toBe(false);
	});
});
