import { axeViolations, open, settled } from "./support/checks";
import { expect, test } from "./support/fixtures";

const accent = (page: import("@playwright/test").Page) =>
	page.evaluate(() =>
		document.documentElement.style.getPropertyValue("--accent"),
	);

test("picking a palette and a mode recolours the app at once", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	const palettes = ui.within(ui.list({ name: "Palette" }));
	await expect(palettes.button({ name: "Reading room" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	expect(await accent(page)).toBe("");

	await palettes.button({ name: "Ember" }).click();
	await expect(palettes.button({ name: "Ember" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	expect(await accent(page)).toMatch(/^light-dark\(#\w{6}, #\w{6}\)$/);

	await ui
		.within(ui.toolbar({ name: "Mode" }))
		.button({ name: "Dark" })
		.click();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	await ui.link({ name: "Stories" }).click();
	await expect(ui.button({ name: "Theme: Dark" })).toBeVisible();
	expect(await accent(page)).not.toBe("");
});

test("a new palette is previewed, saved, selected, and can be deleted again", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	await ui.button({ name: "New palette" }).click();
	const name = ui.textbox({ name: "Name" });
	await expect(name).toBeFocused();

	await ui.button({ name: "Save palette" }).click();
	await expect(page.getByText("Give the palette a name.")).toBeVisible();

	await name.fill("Plum");
	await ui.button({ name: "Text", exact: true }).click();
	const text = ui.textbox({ name: "Text colour", exact: true });
	await text.fill("not a colour");
	await text.blur();
	await expect(page.getByText("Use six letters or digits")).toBeVisible();
	await text.fill("#2A1B3D");
	await text.press("Enter");
	await ui.textbox({ name: "Accent colour", exact: true }).fill("#FFD43B");
	await ui.textbox({ name: "Accent colour", exact: true }).press("Enter");
	await expect(
		page.getByText("Adjusted: The accent was darkened"),
	).toBeVisible();

	await ui.button({ name: "Save palette" }).click();
	const toast = ui.region({ name: "Notifications", exact: true });
	await expect(toast).toContainText("Saved Plum");
	await expect(ui.button({ name: "New palette" })).toBeFocused();
	await expect(ui.button({ name: "Plum", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	expect(await accent(page)).not.toBe("");

	await ui.button({ name: "Delete Plum" }).click();
	await ui.within(ui.alertdialog()).button({ name: "Delete" }).click();
	await expect(toast).toContainText("Deleted Plum");
	await expect(ui.button({ name: "Delete Plum" })).toHaveCount(0);
	await expect(ui.button({ name: "New palette" })).toBeFocused();
	await expect(ui.button({ name: "Reading room" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	expect(await accent(page)).toBe("");
});

test("editing a palette saves the change and keeps it selected", async ({
	page,
	ui,
}) => {
	await open(page, "/settings");
	await ui.button({ name: "Sunset", exact: true }).click();
	const before = await accent(page);

	await ui.button({ name: "Edit Sunset" }).click();
	await ui.textbox({ name: "Name" }).fill("Dusk");
	const accentField = ui.textbox({
		name: "Accent colour",
		exact: true,
	});
	await accentField.fill("#0F766E");
	await accentField.press("Enter");
	await ui.button({ name: "Save palette" }).click();

	await expect(ui.region({ name: "Notifications", exact: true })).toContainText(
		"Saved Dusk",
	);
	await expect(ui.button({ name: "Dusk", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(ui.button({ name: "Edit Sunset" })).toHaveCount(0);
	expect(await accent(page)).not.toBe(before);
});

test("the chosen AI chat is where Chat with AI goes", async ({ page, ui }) => {
	await open(page, "/settings");
	const chats = ui.within(ui.toolbar({ name: "AI chat" }));
	await expect(chats.button({ name: "ChatGPT" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await chats.button({ name: "Claude" }).click();
	await expect(chats.button({ name: "Claude" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await ui.link({ name: "Stories" }).click();
	const chat = ui.link({ name: /^Chat with AI: / }).first();
	await expect(chat).toHaveAttribute("href", /^https:\/\/claude\.ai\/new\?q=/);
	await expect(chat).toHaveAttribute("title", "Opens Claude in a new tab");
});

for (const palette of ["Ember", "Iris", "Midnight", "Sunset"]) {
	for (const scheme of ["light", "dark"] as const) {
		test(`${palette} passes axe in ${scheme} mode on the feed and in settings`, async ({
			page,
			ui,
		}) => {
			await page.emulateMedia({ colorScheme: scheme });
			await open(page, "/settings");
			await ui.button({ name: palette, exact: true }).click();
			await settled(page);
			expect(await axeViolations(page)).toEqual([]);

			await ui.link({ name: "Stories" }).click();
			await ui.list({ name: "Top stories" }).waitFor();
			await settled(page);
			expect(await axeViolations(page)).toEqual([]);
		});
	}
}
