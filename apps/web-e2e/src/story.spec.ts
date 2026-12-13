import type { Page } from "@playwright/test";
import { open } from "./support/checks";
import { articleStory, showHnStories, threadStory } from "./support/data";
import { expect, test } from "./support/fixtures";

test("Expand all and Collapse all open and close every reply", async ({
	page,
	ui,
}) => {
	await open(page, `/story/${threadStory.id}`);
	const hide = ui.button({ name: /Hide replies/ });
	await expect(hide).toHaveCount(0);
	const collapsed = ui.button({ name: /^\d+ repl(y|ies)$/ });
	await expect(collapsed.first()).toBeVisible();
	await ui.button({ name: "Expand all replies" }).click();
	await expect(hide.first()).toBeVisible();
	await expect(collapsed).toHaveCount(0);
	await expect(
		ui.status().filter({ hasText: "All replies expanded." }),
	).toHaveCount(1);
	await ui.button({ name: "Collapse all replies" }).click();
	await expect(hide).toHaveCount(0);
});

test("opening replies keeps focus on the button", async ({ page, ui }) => {
	await open(page, `/story/${threadStory.id}`);
	const replies = ui.button({ name: /^\d+ repl(y|ies)$/ }).first();
	await replies.focus();
	await page.keyboard.press("Enter");
	await expect(ui.button({ name: /Hide replies/ }).first()).toBeFocused();
});

test("the page title names the story", async ({ page }) => {
	await open(page, `/story/${threadStory.id}`);
	await expect(page).toHaveTitle(`${threadStory.title} · HackerFeed`);
});

const escapeRegExp = (text: string) =>
	text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const storyLinks = [
	{
		entry: "a Show HN title",
		story: showHnStories[0],
		link: (page: Page) =>
			page
				.getByRole("heading", {
					name: (showHnStories[0]?.title ?? "").replace(/^Show HN: /, ""),
				})
				.getByRole("link"),
	},
	{
		entry: "a story's comments link",
		story: articleStory,
		link: (page: Page) =>
			page.getByRole("link", {
				name: new RegExp(
					`^\\d+ comments?: ${escapeRegExp(articleStory.title ?? "")}$`,
				),
			}),
	},
];

for (const { entry, story, link } of storyLinks) {
	test(`opening ${entry} shows the story skeleton until the story loads`, async ({
		page,
	}) => {
		await open(page, "/");
		await link(page).click();
		await expect(
			page.getByRole("status", { name: "Loading story" }),
		).toBeVisible();
		await expect(page).toHaveURL(`/story/${story?.id}`);
		await expect(
			page.getByRole("heading", {
				level: 1,
				name: (story?.title ?? "").replace(/^Show HN: /, ""),
			}),
		).toBeVisible();
		await expect(
			page.getByRole("status", { name: "Loading story" }),
		).toHaveCount(0);
	});
}
