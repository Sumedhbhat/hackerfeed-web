import { open } from "./support/checks";
import { expect, test } from "./support/fixtures";

test("the RSS tab shows followed feeds newest first, or grouped by feed", async ({
	page,
	ui,
}) => {
	await open(page, "/");
	await ui.tab({ name: "RSS" }).click();

	const latest = ui.list({ name: "Latest RSS items" });
	await expect(latest.getByRole("listitem").first()).toContainText(
		"Write-ahead logs in practice",
	);
	await expect(latest.getByRole("listitem").nth(1)).toContainText(
		"State space models",
	);

	await ui.button({ name: "Feed", exact: true }).click();
	await expect(ui.heading({ name: "Systems Weekly" })).toBeVisible();
	await expect(ui.list({ name: "Paper Trail items" })).toContainText(
		"How to read an ablation table",
	);
});

test("a feed is checked, previewed and added from the profile", async ({
	page,
	ui,
}) => {
	await open(page, "/profile");
	await ui.link({ name: "RSS feeds" }).click();
	await expect(page).toHaveURL("/rss");

	const address = ui.textbox({ name: "Feed address" });
	await address.fill("http://localhost/feed.xml");
	await ui.button({ name: "Check connection" }).click();
	await expect(page.getByText("That address isn't allowed.")).toBeVisible();

	await ui.button({ name: "Frontend Field Notes" }).click();
	await expect(address).toHaveValue("https://frontend.example.net/rss.xml");
	await ui.button({ name: "Check connection" }).click();
	await expect(page.getByText("Connection works")).toBeVisible();
	await expect(page.getByText("2 posts")).toBeVisible();

	await ui.button({ name: "Systems Weekly", exact: true }).click();
	await expect(page.getByText("Connection works")).toBeHidden();
	await ui.button({ name: "Frontend Field Notes" }).click();
	await ui.button({ name: "Check connection" }).click();
	await expect(page.getByText("Connection works")).toBeVisible();

	await ui.button({ name: "Add feed" }).click();
	await expect(page.getByText("Added Frontend Field Notes.")).toBeVisible();
	await expect(ui.heading({ name: "Your feeds (3)" })).toBeVisible();

	await ui.link({ name: "Stories" }).click();
	await ui.tab({ name: "RSS" }).click();
	await expect(ui.list({ name: "Latest RSS items" })).toContainText(
		"View transitions that don't fight your router",
	);
});

test("removing a feed takes its posts out of the RSS tab", async ({
	page,
	ui,
}) => {
	await open(page, "/rss");
	await ui.button({ name: "Remove Paper Trail" }).click();
	await ui.button({ name: "Remove feed" }).click();
	await expect(ui.heading({ name: "Your feeds (1)" })).toBeVisible();

	await ui.link({ name: "Stories" }).click();
	await ui.tab({ name: "RSS" }).click();
	await expect(ui.list({ name: "Latest RSS items" })).not.toContainText(
		"State space models",
	);
});
