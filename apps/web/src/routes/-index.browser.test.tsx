import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route as IndexRoute } from "#/routes/index";

vi.mock("#/hooks/useAuthSession", () => ({
	useAuthSession: () => ({ isLoading: false, user: null }),
}));

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

it("shows the feed's skeleton while Hacker News is still answering", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(() => new Promise(() => undefined)),
	);
	const queryClient = new QueryClient();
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

	expect(await screen.findByText("Loading stories")).toBeTruthy();
});
