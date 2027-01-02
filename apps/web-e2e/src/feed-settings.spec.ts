import { open } from "./support/checks";
import { bestStories, newestStory } from "./support/data";
import { expect, test } from "./support/fixtures";

test("the Hacker News view decides which of its stories are in the feed", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await ui.link({ name: "Feed settings" }).click();
	const views = ui.within(ui.toolbar({ name: "Default view" }));
	await views.button({ name: "New" }).click();
	await ui.link({ name: "Stories" }).click();
	const stories = ui.list({ name: "Stories" });
	await expect(stories).toContainText(newestStory.title ?? "");

	await ui.link({ name: "Feed settings" }).click();
	await expect(views.button({ name: "New" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await views.button({ name: "Best" }).click();
	await ui.link({ name: "Stories" }).click();
	await expect(stories).toContainText(bestStories[0].title ?? "");
	await expect(stories).not.toContainText(newestStory.title ?? "");
});

test("any source can be switched off, down to an empty feed", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	await ui.button({ name: "Show in feed: Hacker News" }).click();
	await ui.button({ name: "Show in feed: Paper Trail" }).click();
	await ui.link({ name: "Stories" }).click();
	const stories = ui.list({ name: "Stories" });
	await expect(stories).toContainText("Systems Weekly");
	await expect(stories).not.toContainText("Paper Trail");
	await expect(stories).not.toContainText("Hacker News");

	await ui.link({ name: "Feed settings" }).click();
	await ui.button({ name: "Show in feed: Systems Weekly" }).click();
	await ui.link({ name: "Stories" }).click();
	await expect(ui.heading({ name: "Your feed is empty." })).toBeVisible();
});

test("the general settings cut off old posts and hide summaries", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	await ui.button({ name: "Show in feed: Hacker News" }).click();
	await ui.link({ name: "Stories" }).click();
	const stories = ui.list({ name: "Stories" });
	await expect(stories).toContainText("Cache invalidation, four ways");
	await expect(stories).toContainText("three submission patterns");

	await ui.link({ name: "Feed settings" }).click();
	await ui.button({ name: "Past week" }).click();
	await ui.button({ name: "Show summaries under titles" }).click();
	await ui.link({ name: "Stories" }).click();
	await expect(stories).toContainText("io_uring for people");
	await expect(stories).not.toContainText("Cache invalidation, four ways");
	await expect(stories).not.toContainText("three submission patterns");
});

test("an RSS feed is checked, previewed and added to the feed", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	const address = ui.textbox({ name: "Feed address" });
	await address.fill("http://localhost/feed.xml");
	await ui.button({ name: "Check connection" }).click();
	await expect(page.getByText("That address isn't allowed.")).toBeVisible();

	await ui.button({ name: "Frontend Field Notes" }).click();
	await expect(address).toHaveValue("https://frontend.example.net/rss.xml");
	await ui.button({ name: "Check connection" }).click();
	await expect(page.getByText("Connection works")).toBeVisible();

	await ui.button({ name: "Cancel" }).click();
	await expect(address).toBeFocused();
	await ui.button({ name: "Check connection" }).click();
	await ui.button({ name: "Add feed" }).click();
	await expect(page.getByText("Added Frontend Field Notes.")).toBeVisible();
	await expect(address).toBeFocused();
	await expect(
		ui.button({ name: "Show in feed: Frontend Field Notes" }),
	).toHaveAttribute("aria-pressed", "true");

	await ui.link({ name: "Stories" }).click();
	await expect(ui.list({ name: "Stories" })).toContainText(
		"View transitions that don't fight your router",
	);
});

test("removing an RSS feed takes its posts out of the feed", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	await ui.button({ name: "Remove Paper Trail" }).click();
	await ui.button({ name: "Remove feed" }).click();
	await expect(ui.heading({ name: "Paper Trail" })).toHaveCount(0);

	await ui.link({ name: "Stories" }).click();
	const stories = ui.list({ name: "Stories" });
	await expect(stories).toContainText("Systems Weekly");
	await expect(stories).not.toContainText("Paper Trail");
});
