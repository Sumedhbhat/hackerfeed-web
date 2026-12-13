import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { ui } from "./roles";

function mount(html: string) {
	document.body.innerHTML = html;
}

afterEach(() => {
	document.body.innerHTML = "";
});

describe("ui", () => {
	it("finds the element getByRole finds", () => {
		mount(`<button>Save</button><a href="/saved">Saved</a>`);
		expect(ui.button({ name: "Save" })).toBe(
			screen.getByRole("button", { name: "Save" }),
		);
		expect(ui.link({ name: /saved/i })).toBe(
			screen.getByRole("link", { name: /saved/i }),
		);
	});

	it("passes getByRole's options through", () => {
		mount(`
			<h1>Feed</h1>
			<h2>Top stories</h2>
			<button aria-pressed="true">Save</button>
			<button aria-pressed="false">Save</button>
			<div hidden><button>Details</button></div>
		`);
		expect(ui.heading({ level: 2 }).textContent).toBe("Top stories");
		expect(
			ui.button({ name: "Save", pressed: true }).getAttribute("aria-pressed"),
		).toBe("true");
		expect(ui.button({ name: "Details", hidden: true }).textContent).toBe(
			"Details",
		);
	});

	it("covers every ARIA role, not just the common ones", () => {
		mount(`
			<div role="alertdialog" aria-label="Clear papers"></div>
			<input type="search" aria-label="Search saved papers" />
			<div role="tabpanel" aria-label="Stories"></div>
			<nav aria-label="Primary"></nav>
		`);
		expect(ui.alertdialog({ name: "Clear papers" })).toBeTruthy();
		expect(ui.searchbox({ name: "Search saved papers" })).toBeTruthy();
		expect(ui.tabpanel({ name: "Stories" })).toBeTruthy();
		expect(ui.navigation({ name: "Primary" })).toBeTruthy();
	});

	it("throws what getByRole throws when nothing or more than one matches", () => {
		mount(`<button>Save</button><button>Save</button>`);
		expect(() => ui.link()).toThrow(/Unable to find an accessible element/);
		expect(() => ui.button({ name: "Save" })).toThrow(
			/Found multiple elements with the role "button"/,
		);
	});

	it("types the element it returns", () => {
		mount(`<button disabled>Save</button>`);
		expect(ui.button<HTMLButtonElement>({ name: "Save" }).disabled).toBe(true);
	});
});

describe("ui.query", () => {
	it("returns null when nothing matches", () => {
		mount(`<button>Save</button>`);
		expect(ui.query.button({ name: "Undo" })).toBeNull();
		expect(ui.query.button({ name: "Save" })).toBe(
			screen.getByRole("button", { name: "Save" }),
		);
	});
});

describe("ui.find", () => {
	it("waits for the element to appear", async () => {
		mount(`<div id="slot"></div>`);
		setTimeout(() => {
			document.getElementById("slot")?.append(
				Object.assign(document.createElement("button"), {
					textContent: "Undo",
				}),
			);
		}, 20);
		const undo = await ui.find.button({ name: "Undo" });
		expect(undo.textContent).toBe("Undo");
	});

	it("rejects when the element never appears", async () => {
		mount(`<div></div>`);
		await expect(
			ui.find.button({ name: "Undo" }, { timeout: 50 }),
		).rejects.toThrow(/Unable to find role="button"/);
	});
});

describe("ui.within", () => {
	it("scopes every variant to the element", async () => {
		mount(`
			<section aria-label="Stories">
				<button>Clear</button><a href="/story/1">Story</a><h3>Recent</h3>
			</section>
			<section aria-label="Papers"><button>Clear</button><h3>Saved</h3></section>
		`);
		const papers = ui.within(ui.region({ name: "Papers" }));
		const clear = papers.button({ name: "Clear" });
		expect(clear.closest("section")?.getAttribute("aria-label")).toBe("Papers");
		expect(papers.query.link()).toBeNull();
		expect((await papers.find.heading({ level: 3 })).textContent).toBe("Saved");
	});

	it("is not mistaken for a promise when returned from an async function", async () => {
		mount(`<section aria-label="Papers"></section>`);
		const papers = ui.within(ui.region({ name: "Papers" }));
		expect(await Promise.resolve(papers)).toBe(papers);
		expect(await Promise.resolve(ui)).toBe(ui);
		expect(await Promise.resolve(ui.query)).toBe(ui.query);
		expect(await Promise.resolve(ui.find)).toBe(ui.find);
	});
});
