import { LiveStatus } from "@hackerfeed/ui/atoms/LiveStatus";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

// Client-side navigation gives screen readers no cue, so announce when a page
// is loading and then its title (not on first load, where the browser reads it itself).
export function RouteAnnouncer() {
	const router = useRouter();
	const showingPending = useRouterState({
		select: (state) =>
			state.matches.some((match) => match.status === "pending"),
	});
	const [message, setMessage] = useState("");

	useEffect(() => {
		if (showingPending) setMessage("Loading page");
	}, [showingPending]);

	useEffect(() => {
		let navigated = false;
		const announceTitle = () =>
			requestAnimationFrame(() => setMessage(document.title));
		const titleChanges = new MutationObserver(() => {
			if (navigated) announceTitle();
		});
		titleChanges.observe(document.head, {
			childList: true,
			subtree: true,
			characterData: true,
		});
		const unsubscribe = router.subscribe(
			"onRendered",
			({ fromLocation, pathChanged }) => {
				if (fromLocation && pathChanged) {
					navigated = true;
					announceTitle();
				}
			},
		);
		return () => {
			titleChanges.disconnect();
			unsubscribe();
		};
	}, [router]);

	return <LiveStatus message={message} />;
}
