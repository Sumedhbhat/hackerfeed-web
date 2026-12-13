import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ui } from "../testing/roles";
import { Button, buttonClassName } from "./Button";

describe("Button", () => {
	it("renders a non-submitting primary button by default", () => {
		render(<Button>Save</Button>);
		const button = ui.button({ name: "Save" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.className).toBe(buttonClassName("primary"));
	});
});
