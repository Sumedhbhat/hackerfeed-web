import type { Locator } from "@playwright/test";
import { horizontalOverflow, open } from "./support/checks";
import { expect, test } from "./support/fixtures";

const WIDTHS = [320, 360, 375, 390, 414, 430, 479, 480, 600, 640, 768];

async function middle(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error("Not laid out");
	return box.y + box.height / 2;
}

for (const width of WIDTHS) {
	test(`at ${width}px the header's buttons stay on the logo's row and the links on one row`, async ({
		page,
		ui,
	}, testInfo) => {
		test.skip(testInfo.project.name !== "phone", "Sets its own widths");
		await page.setViewportSize({ width, height: 844 });
		await open(page, "/");
		const header = ui.within(ui.banner());
		const links = ui.within(header.navigation({ name: "Main" })).link();
		await expect(links.filter({ hasText: /^Saved\s*\d+$/ })).toBeVisible();

		const logo = await middle(header.link({ name: "HackerFeed" }));
		for (const control of [
			header.link({ name: /^Notifications/ }),
			header.button({ name: /^Theme:/ }),
			header.button({ name: /user menu$/ }),
		])
			expect(Math.abs((await middle(control)) - logo)).toBeLessThanOrEqual(2);

		const rows = new Set(
			await Promise.all(
				(await links.all()).map(async (link) => Math.round(await middle(link))),
			),
		);
		expect(rows.size).toBe(1);
		expect(await horizontalOverflow(page)).toBe(0);
	});
}
