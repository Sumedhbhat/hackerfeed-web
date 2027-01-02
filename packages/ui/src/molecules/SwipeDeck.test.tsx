import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ui } from "../testing/roles";
import { SwipeDeck } from "./SwipeDeck";

const onSwipe = vi.fn();

const deck = (...labels: string[]) => (
	<SwipeDeck
		aria-label="Deck"
		cards={labels.map((label) => ({ key: label, label, content: label }))}
		onSwipe={onSwipe}
		actions={{ left: "Skip", right: "Save", up: "Read" }}
		hint=""
		empty={null}
	/>
);

beforeEach(() => {
	onSwipe.mockReset();
	Element.prototype.setPointerCapture = vi.fn();
});
afterEach(cleanup);

it("leaves modified and held arrow keys alone", () => {
	render(deck("A", "B"));
	const region = ui.region({ name: "Deck" });

	for (const held of [
		{ altKey: true },
		{ ctrlKey: true },
		{ metaKey: true },
		{ repeat: true },
	])
		fireEvent.keyDown(region, { key: "ArrowLeft", ...held });
	expect(onSwipe).not.toHaveBeenCalled();

	fireEvent.keyDown(region, { key: "ArrowLeft" });
	expect(onSwipe).toHaveBeenCalledExactlyOnceWith("A", "left");
});

it("drops a drag whose card left the deck", () => {
	const { rerender } = render(deck("A", "B"));
	const at = (clientX: number) => ({ pointerId: 1, button: 0, clientX });
	fireEvent.pointerDown(ui.article({ name: "A" }), at(0));
	fireEvent.pointerMove(ui.article({ name: "A" }), at(200));

	rerender(deck("B"));
	fireEvent.pointerUp(ui.article({ name: "B" }), at(200));
	expect(onSwipe).not.toHaveBeenCalled();

	fireEvent.pointerDown(ui.article({ name: "B" }), at(0));
	fireEvent.pointerMove(ui.article({ name: "B" }), at(200));
	fireEvent.pointerUp(ui.article({ name: "B" }), at(200));
	expect(onSwipe).toHaveBeenCalledExactlyOnceWith("B", "right");
});
