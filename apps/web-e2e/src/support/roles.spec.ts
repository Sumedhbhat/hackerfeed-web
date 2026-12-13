import { expect, test } from "./fixtures";
import { roles } from "./roles";

test.beforeEach(async ({ page }) => {
	await page.setContent(`
		<main>
			<h1>Saved</h1>
			<h2>Stories</h2>
			<section aria-label="Stories">
				<button aria-pressed="true">Saved First</button>
				<button aria-pressed="false">Save Second</button>
			</section>
			<section aria-label="Papers">
				<button aria-pressed="true">Saved First</button>
				<input type="search" aria-label="Search saved papers" />
			</section>
			<div role="alertdialog" aria-label="Clear papers"><button>Clear</button></div>
		</main>
	`);
});

test("ui.<role> is page.getByRole for that role", async ({ page, ui }) => {
	await expect(ui.main()).toHaveCount(1);
	await expect(ui.searchbox({ name: "Search saved papers" })).toHaveCount(1);
	await expect(ui.alertdialog({ name: "Clear papers" })).toHaveCount(1);
	expect(ui.button({ name: /^Saved / }).toString()).toBe(
		page.getByRole("button", { name: /^Saved / }).toString(),
	);
});

test("passes getByRole's options through", async ({ ui }) => {
	await expect(ui.heading({ level: 2 })).toHaveText("Stories");
	await expect(ui.button({ name: /^Save/, pressed: false })).toHaveText(
		"Save Second",
	);
	await expect(ui.button({ name: "Saved", exact: true })).toHaveCount(0);
	await expect(ui.button({ name: "Saved" })).toHaveCount(2);
});

test("ui.within scopes to a locator", async ({ ui }) => {
	const papers = ui.within(ui.region({ name: "Papers" }));
	await expect(papers.button({ name: "Saved First" })).toHaveCount(1);
	await expect(papers.button({ name: "Save Second" })).toHaveCount(0);
	await expect(papers.searchbox()).toHaveCount(1);
});

test("is not mistaken for a promise when returned from an async function", async ({
	ui,
}) => {
	const papers = ui.within(ui.region({ name: "Papers" }));
	expect(await Promise.resolve(papers)).toBe(papers);
	expect(await Promise.resolve(ui)).toBe(ui);
});

test("roles() works on any page or locator", async ({ page }) => {
	await expect(roles(page).button({ name: "Clear" })).toHaveCount(1);
	await expect(
		roles(page.getByRole("alertdialog")).button({ name: "Clear" }),
	).toHaveCount(1);
});
