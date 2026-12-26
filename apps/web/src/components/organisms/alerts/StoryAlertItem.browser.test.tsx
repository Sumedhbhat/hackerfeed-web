import type { StoryAlertNotification } from "@hackerfeed/entity-state/notifications";
import { ui } from "@hackerfeed/ui/testing/roles";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StoryAlertItem } from "./StoryAlertItem";

const calls = vi.hoisted(() => ({
	opened: [] as string[],
	feedback: [] as unknown[],
	views: [] as string[],
}));

vi.mock("#/hooks/useInterestAlerts", () => ({
	useInterestAlertActions: () => ({
		opened: { mutate: (id: string) => calls.opened.push(id) },
		feedback: { mutate: (input: unknown) => calls.feedback.push(input) },
	}),
}));
vi.mock("#/hooks/useViewActivity", () => ({
	useViewActivity: () => ({
		recordStoryView: (_story: unknown, action: string) =>
			calls.views.push(action),
	}),
}));
vi.mock("@tanstack/react-router", async () => ({
	createLink: (await import("#/test/createLinkMock")).createLinkMock,
}));

const ALERT_ID = "00000000-0000-4000-8000-000000000001";

function notification(
	story: Partial<StoryAlertNotification["story"]> = {},
): StoryAlertNotification {
	return {
		id: "n1",
		kind: "story_alert",
		createdAt: "2026-12-16T12:00:00.000Z",
		read: false,
		story: {
			alertId: ALERT_ID,
			hnStoryId: 42,
			title: "Rust 2.0 is out",
			url: "https://example.com/rust",
			points: 420,
			commentCount: 80,
			postedAt: "2026-12-16T09:00:00.000Z",
			topic: "rust",
			openedAt: null,
			feedback: null,
			...story,
		},
	};
}

function renderItem(item = notification()) {
	return render(
		<ul>
			<StoryAlertItem notification={item} timeZone="UTC" />
		</ul>,
	);
}

afterEach(() => {
	cleanup();
	calls.opened.length = 0;
	calls.feedback.length = 0;
	calls.views.length = 0;
});

describe("StoryAlertItem", () => {
	it("records an open from the alert, once", () => {
		renderItem();
		fireEvent.click(ui.link({ name: "Rust 2.0 is out" }));
		expect(calls.opened).toEqual([ALERT_ID]);
		expect(calls.views).toEqual(["read"]);
	});

	it("doesn't record the open again for an alert already opened", () => {
		renderItem(notification({ openedAt: "2026-12-16T12:05:00.000Z" }));
		fireEvent.click(ui.link({ name: "Rust 2.0 is out" }));
		expect(calls.opened).toEqual([]);
		expect(calls.views).toEqual(["read"]);
	});

	it("sends Not for me, and clears it when pressed again", () => {
		const { rerender } = renderItem();
		fireEvent.click(ui.button({ name: "Not interested: Rust 2.0 is out" }));
		rerender(
			<ul>
				<StoryAlertItem
					notification={notification({ feedback: "not_interested" })}
					timeZone="UTC"
				/>
			</ul>,
		);
		fireEvent.click(ui.button({ name: "Not interested: Rust 2.0 is out" }));
		expect(calls.feedback).toEqual([
			{ id: ALERT_ID, feedback: "not_interested" },
			{ id: ALERT_ID, feedback: null },
		]);
	});
});
