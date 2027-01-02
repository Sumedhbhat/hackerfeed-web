import { ui } from "@hackerfeed/ui/testing/roles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route as IndexRoute } from "#/routes/index";

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: null }),
}));

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function renderStories() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
		component: Outlet,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([
			createRoute({
				...IndexRoute.options,
				path: "/",
				getParentRoute: () => rootRoute,
			} as never),
		]),
		context: { queryClient },
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router as never} />
		</QueryClientProvider>,
	);
}

it("shows the feed's skeleton while Hacker News is still answering", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(() => new Promise(() => undefined)),
	);
	renderStories();

	expect(await screen.findByText("Loading stories")).toBeTruthy();
});

it("asks Hacker News again when the reader retries a failed feed", async () => {
	let online = false;
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: RequestInfo | URL) => {
			if (!online) throw new Error("offline");
			const url = input instanceof Request ? input.url : String(input);
			return Response.json(
				url.includes("/item/")
					? { id: 7, type: "story", title: "Back online", by: "author" }
					: [7],
			);
		}),
	);
	renderStories();
	const retry = await screen.findByText(/^Retry/, {}, { timeout: 4000 });

	online = true;
	fireEvent.click(retry);

	const top = await ui.find.list({ name: "Top stories" });
	expect(within(top).getByText("Back online")).toBeTruthy();
});
