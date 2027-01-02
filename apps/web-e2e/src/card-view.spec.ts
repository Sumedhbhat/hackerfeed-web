import type { Page } from "@playwright/test";
import {
	axeViolations,
	horizontalOverflow,
	open,
	settled,
} from "./support/checks";
import { topStories } from "./support/data";
import { expect, test } from "./support/fixtures";
import { type RoleLocators, roles } from "./support/roles";

type Story = (typeof topStories)[number];

const isShowHn = (story: Story) => /^Show HN:/.test(story.title ?? "");
const ordinary = topStories.find(
	(story) => story.url?.startsWith("https://") && !isShowHn(story),
) as Story;
const showHn = topStories.find(
	(story) => story.url?.startsWith("https://") && isShowHn(story),
) as Story;
const withoutLink = topStories.find((story) => !story.url) as Story;

const switchCardView = (ui: RoleLocators, value: "On" | "Off") =>
	ui
		.within(ui.toolbar({ name: "Card view" }))
		.button({ name: value })
		.click();

const viewSwitch = (ui: RoleLocators) => ui.toolbar({ name: "View" });

async function openCards(page: Page) {
	const ui = roles(page);
	await open(page, "/settings");
	await switchCardView(ui, "On");
	await ui.link({ name: "Stories" }).click();
	await ui.within(viewSwitch(ui)).button({ name: "Cards" }).click();
	await expect(ui.button({ name: /^Skip: / })).toBeVisible();
}

async function skipTo(page: Page, story: Story) {
	const ui = roles(page);
	const target = ui.button({ name: `Read: ${story.title}`, exact: true });
	for (const { title } of topStories.slice(0, topStories.indexOf(story)))
		await ui.button({ name: `Skip: ${title}`, exact: true }).click();
	await expect(target).toBeVisible();
	return target;
}

async function swipeUp(page: Page, story: Story) {
	const box = await roles(page)
		.article({ name: story.title ?? "", exact: true })
		.boundingBox();
	if (!box) throw new Error("The card is not on screen");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	const touch = await page.context().newCDPSession(page);
	const send = (type: "touchStart" | "touchMove" | "touchEnd", dy: number) =>
		touch.send("Input.dispatchTouchEvent", {
			type,
			touchPoints: type === "touchEnd" ? [] : [{ x, y: y - dy }],
		});
	await send("touchStart", 0);
	for (const dy of [30, 70, 110, 150]) await send("touchMove", dy);
	await send("touchEnd", 150);
}

test("Stories shows only the list until the reader turns card view on", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await expect(ui.list({ name: "Top stories" })).toBeVisible();
	await expect(viewSwitch(ui)).toHaveCount(0);

	await openCards(page);
	await settled(page);
	expect(await axeViolations(page)).toEqual([]);
	expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

test("turning card view off brings the list back where Cards was open", async ({
	page,
	ui,
}) => {
	await openCards(page);
	await ui.button({ name: /user menu$/ }).click();
	await ui.menuitem({ name: "Settings" }).click();
	await switchCardView(ui, "Off");
	await page.goBack();
	await expect(ui.list({ name: "Top stories" })).toBeVisible();
	await expect(viewSwitch(ui)).toHaveCount(0);
});

for (const [kind, story] of [
	["an ordinary story", ordinary],
	["a Show HN post with a link", showHn],
] as const) {
	test(`Read, the up arrow and a swipe up each open the article of ${kind}`, async ({
		page,
		context,
		ui,
	}) => {
		await openCards(page);
		const read = await skipTo(page, story);
		const undo = ui.button({ name: "Undo" });
		const actions = [
			() => read.click(),
			() => ui.region({ name: /^Stories to sort/ }).press("ArrowUp"),
			() => swipeUp(page, story),
		];
		for (const act of actions) {
			const popup = context.waitForEvent("page");
			await act();
			const article = await popup;
			await article.waitForURL(story.url ?? "");
			await article.close();
			await expect(page).toHaveURL("/");
			await undo.click();
			await expect(read).toBeVisible();
		}
	});
}

test("Read opens the discussion of a post without a link", async ({ page }) => {
	await openCards(page);
	await (await skipTo(page, withoutLink)).click();
	await expect(page).toHaveURL(`/story/${withoutLink.id}`);
});
