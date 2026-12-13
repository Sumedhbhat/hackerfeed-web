import { axeViolations, open } from "./support/checks";
import { expect, test } from "./support/fixtures";

test.use({ timezoneId: "Asia/Kolkata", locale: "en-GB" });

test("a daily digest is set with a time picker, in the reader's own labelled zone", async ({
	page,
}) => {
	await open(page, "/settings");
	const modes = page.getByRole("toolbar", { name: "Paper notifications" });
	await expect(modes.getByRole("button", { name: "Off" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await modes.getByRole("button", { name: "Daily digest" }).click();
	const time = page.getByLabel("Digest time");
	await expect(time).toHaveValue("08:00");
	await expect(time).toHaveAttribute("type", "time");
	await expect(
		page.getByText(
			/^In Asia\/(Kolkata|Calcutta) \(GMT\+5:30\)\. Next digest: \w{3} \d{1,2} \w{3,4}, 08:00 GMT\+5:30\.$/,
		),
	).toBeVisible();

	await time.fill("20:15");
	await expect(
		page.getByText(/Next digest: .*, 20:15 GMT\+5:30\.$/),
	).toBeVisible();
	expect(await axeViolations(page)).toEqual([]);
});

test("new papers can be chosen instead of a digest", async ({ page }) => {
	await open(page, "/settings");
	const modes = page.getByRole("toolbar", { name: "Paper notifications" });

	await modes.getByRole("button", { name: "New papers" }).click();

	await expect(
		modes.getByRole("button", { name: "New papers" }),
	).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByLabel("Digest time")).toBeHidden();
	await expect(page.getByText(/each time a new edition/)).toBeVisible();
});

test("the header bell counts unread notifications and opening the inbox reads them", async ({
	page,
}) => {
	await open(page, "/");

	await page
		.getByRole("link", { name: "Notifications, 1 unread", exact: true })
		.click();

	await expect(
		page.getByRole("heading", { level: 1, name: "Notifications" }),
	).toBeVisible();
	const inbox = page.getByRole("list", { name: "Notifications" });
	await expect(
		inbox.getByRole("link", { name: /just arrived$/ }),
	).toBeVisible();
	await expect(
		page.getByRole("link", { name: "Notifications", exact: true }),
	).toBeVisible();

	await inbox.getByRole("link", { name: /just arrived$/ }).click();
	await expect(page).toHaveURL(/\/papers\?date=\d{4}-\d{2}-\d{2}$/);
});
