import { test as base, expect } from "@playwright/test";
import { type RoleLocators, roles } from "./roles";

export const test = base.extend<{
	stubbedNetwork: undefined;
	ui: RoleLocators;
}>({
	stubbedNetwork: [
		async ({ context, baseURL }, use) => {
			await context.route(
				(url) => !url.href.startsWith(baseURL ?? ""),
				(route) =>
					route.fulfill({
						contentType: "text/html",
						body: "<title>external</title>",
					}),
			);
			await use(undefined);
		},
		{ auto: true },
	],
	ui: async ({ page }, use) => {
		await use(roles(page));
	},
});

export { expect };
