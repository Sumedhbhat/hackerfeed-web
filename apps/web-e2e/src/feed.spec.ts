import { open } from "./support/checks";
import {
	articleStory,
	discussionStory,
	readStory,
	unreadStory,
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
	const card = ui.listitem().filter({ hasText: articleStory.title ?? "" });
	const popup = context.waitForEvent("page");
	await card.click({ position: { x: 8, y: 8 } });
	expect((await popup).url()).toBe(articleStory.url);
});

test("Ask HN and Show HN posts open their discussion here", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await ui.button({ name: /^Load \d+ more/ }).click();
	const title = (discussionStory.title ?? "").replace(/^(Ask|Show) HN: /, "");
	await ui
		.within(ui.heading({ name: title }))
		.link()
		.click();
	await expect(page).toHaveURL(`/story/${discussionStory.id}`);
});

test("Hacker News and RSS posts share one list, newest first", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await expect(ui.tab()).toHaveCount(0);
	const cards = ui.within(ui.list({ name: "Stories" })).listitem();
	await expect(cards.filter({ hasText: "Hacker News" })).not.toHaveCount(0);
	await expect(cards.filter({ hasText: "Systems Weekly" })).not.toHaveCount(0);
	await expect(cards.filter({ hasText: "Paper Trail" })).not.toHaveCount(0);

	const minutes: Record<string, number> = { minute: 1, hour: 60, day: 1440 };
	const ages = (await cards.allInnerTexts()).map((text) => {
		const age = /(\d+) (minute|hour|day)s? ago/i.exec(text);
		return age ? Number(age[1]) * minutes[age[2]] : 0;
	});
	expect(ages).toEqual([...ages].sort((a, b) => a - b));
});

test("Load more puts focus on the first new story", async ({ page, ui }) => {
	await open(page, "/");
	const stories = ui.within(ui.list({ name: "Stories" })).listitem();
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

test("Back while a story is still loading keeps the feed's stories, scroll and focus", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	const stories = ui.within(ui.list({ name: "Stories" })).listitem();
	await expect(stories.first()).toBeVisible();
	const firstBatch = await stories.count();
	await ui.button({ name: /^Load \d+ more/ }).click();
	await expect(stories).not.toHaveCount(firstBatch);
	await expect(ui.main().locator("[aria-busy=true]")).toHaveCount(0);
	const loaded = await stories.count();
	// A story with comments still to fetch, so it opens with the skeleton.
	const comments = ui.link({ name: /^[1-9]\d* comments?: / }).last();
	await comments.scrollIntoViewIfNeeded();
	await comments.focus();
	const scrolled = await page.evaluate(() => window.scrollY);

	await page.keyboard.press("Enter");
	await expect(ui.status({ name: "Loading story" })).toBeVisible();
	await page.goBack();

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
	const title = (story: typeof unreadStory) =>
		ui
			.list({ name: "Stories" })
			.getByText((story.title ?? "").replace(/^(Ask|Show) HN: /, ""), {
				exact: true,
			});
	await ui.button({ name: /^Load \d+ more/ }).click();
	await ui.button({ name: /^Load \d+ more/ }).click();
	await expect(title(readStory)).toHaveAttribute("data-viewed");

	await expect(title(unreadStory)).not.toHaveAttribute("data-viewed");
	await ui
		.link({ name: /^\d+ comments?: / })
		.and(page.locator(`[href="/story/${unreadStory.id}"]`))
		.click();
	await expect(page).toHaveURL(`/story/${unreadStory.id}`);
	await page.goBack();
	await expect(title(unreadStory)).toHaveAttribute("data-viewed");
});
