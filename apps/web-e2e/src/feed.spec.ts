import { open } from "./support/checks";
import {
	articleStory,
	bestStories,
	discussionStory,
	newestStory,
} from "./support/data";
import { expect, test } from "./support/fixtures";

test("the feed has no site footer", async ({ page, ui }) => {
	await open(page, "/");
	await expect(ui.contentinfo()).toHaveCount(0);
});

test("a click anywhere on an article's card opens the article in a new tab", async ({
	page,
	context,
	ui,
}) => {
	await open(page, "/");
	const card = ui.listitem().filter({ hasText: articleStory.title });
	const popup = context.waitForEvent("page");
	await card.click({ position: { x: 8, y: 8 } });
	expect((await popup).url()).toBe(articleStory.url);
});

test("Ask HN and Show HN posts open their discussion here", async ({
	page,
	ui,
}) => {
	test.skip(!discussionStory, "today's snapshot has no Ask HN / Show HN post");
	await open(page, "/");
	const title = (discussionStory?.title ?? "").replace(/^(Ask|Show) HN: /, "");
	await ui
		.within(ui.heading({ name: title }))
		.link()
		.click();
	await expect(page).toHaveURL(`/story/${discussionStory?.id}`);
});

test("Top, New and Best switch the feed", async ({ page, ui }) => {
	await open(page, "/");
	await ui.tab({ name: "New" }).click();
	await expect(ui.tab({ name: "New", selected: true })).toBeVisible();
	await expect(
		ui
			.within(ui.list({ name: "New stories" }))
			.listitem()
			.first(),
	).toContainText(newestStory.title ?? "");
});

test("Load more puts focus on the first new story", async ({ page, ui }) => {
	await open(page, "/");
	const stories = ui.within(ui.list({ name: "Top stories" })).listitem();
	const before = await stories.count();
	await ui.button({ name: /^Load \d+ more/ }).click();
	await expect(stories).not.toHaveCount(before);
	await expect(stories.nth(before).locator(":focus")).toHaveCount(1);
});

test("Back from a story returns focus to the link that opened it", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	const title = (articleStory.title ?? "").replace(
		/[.*+?^${}()|[\]\\]/g,
		"\\$&",
	);
	const comments = ui.link({
		name: new RegExp(`^\\d+ comments?: ${title}$`),
	});
	await comments.focus();
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(`/story/${articleStory.id}`);
	await page.goBack();
	await expect(comments).toBeFocused();
});

test("Back while a story is still loading keeps the feed's tab, stories, scroll and focus", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await ui.tab({ name: "Best" }).click();
	const stories = ui.within(ui.list({ name: "Best stories" })).listitem();
	await expect(stories.first()).toBeVisible();
	const firstBatch = await stories.count();
	await ui.button({ name: /^Load \d+ more/ }).click();
	await expect(stories).not.toHaveCount(firstBatch);
	const loaded = await stories.count();
	// A story with comments still to fetch, so it opens with the skeleton.
	const withComments = bestStories.findIndex(
		(story, index) => index >= firstBatch && story.kids?.length,
	);
	const comments = ui
		.within(stories.nth(withComments))
		.link({ name: /^\d+ comments?: / });
	await comments.scrollIntoViewIfNeeded();
	await comments.focus();
	const scrolled = await page.evaluate(() => window.scrollY);

	await page.keyboard.press("Enter");
	await expect(ui.status({ name: "Loading story" })).toBeVisible();
	await page.goBack();

	await expect(ui.tab({ name: "Best", selected: true })).toBeVisible();
	await expect(stories).toHaveCount(loaded);
	await expect(comments).toBeFocused();
	await expect
		.poll(() => page.evaluate(() => window.scrollY))
		.toBeCloseTo(scrolled, -1);
});

test("the skip link moves focus past the header", async ({ page, ui }) => {
	await open(page, "/");
	await page.keyboard.press("Tab");
	await expect(ui.link({ name: "Skip to content" })).toBeFocused();
	await page.keyboard.press("Enter");
	await page.keyboard.press("Tab");
	await expect(ui.main().locator(":focus")).toHaveCount(1);
});

test("stories the reader opened before, on any device, stay greyed like visited links", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	const cards = ui.within(ui.list({ name: "Top stories" })).listitem();
	const title = (card: typeof cards) =>
		ui.within(ui.within(card).heading({ level: 2 })).link();
	await expect(title(cards.first())).toHaveAttribute("data-viewed");

	const unread = cards.nth(11);
	await expect(title(unread)).not.toHaveAttribute("data-viewed");
	await ui
		.within(unread)
		.link({ name: /^\d+ comments?: / })
		.click();
	await expect(page).toHaveURL(/\/story\/\d+$/);
	await page.goBack();
	await expect(title(cards.nth(11))).toHaveAttribute("data-viewed");
});
