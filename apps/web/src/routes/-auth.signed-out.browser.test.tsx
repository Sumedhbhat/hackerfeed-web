import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({ signIn: vi.fn() }));

vi.mock("@tanstack/react-router", async () => ({
	createLink: (await import("#/test/createLinkMock")).createLinkMock,
	createFileRoute: () => (options: Record<string, unknown>) => options,
}));

vi.mock("#/hooks/useAuthSession", () => authMock);

import { ui } from "@hackerfeed/ui/testing/roles";
import { Route } from "./auth.signed-out";

// createFileRoute is mocked to return its options, so the component sits on Route.
const SignedOutPage = (Route as unknown as { component: ComponentType })
	.component;

afterEach(cleanup);

describe("SignedOutPage", () => {
	it("confirms logout and offers a new sign-in flow", () => {
		render(<SignedOutPage />);

		expect(ui.heading({ name: "You’re signed out" })).toBeDefined();
		fireEvent.click(ui.button({ name: "Sign in" }));

		expect(authMock.signIn).toHaveBeenCalledWith("/");
	});
});
