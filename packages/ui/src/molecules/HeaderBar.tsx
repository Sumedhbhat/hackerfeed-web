import { type ReactNode, useEffect, useRef } from "react";

/** Sticky top bar: brand on the left, navigation links next to it, actions on the far right. */
export function HeaderBar({
	brand,
	links,
	actions,
}: {
	brand: ReactNode;
	links: ReactNode;
	actions: ReactNode;
}) {
	// Publish the header's real height for `scroll-padding-top` (styles.css),
	// so focused content lands below it however tall it wraps.
	const headerRef = useRef<HTMLElement>(null);
	useEffect(() => {
		const header = headerRef.current;
		if (!header || typeof ResizeObserver === "undefined") return;
		const root = document.documentElement;
		// Not sticky on short screens (it would take a third of the view), so nothing to clear then.
		const update = () =>
			root.style.setProperty(
				"--header-height",
				getComputedStyle(header).position === "sticky"
					? `${header.offsetHeight}px`
					: "0px",
			);
		const observer = new ResizeObserver(update);
		observer.observe(header);
		window.addEventListener("resize", update);
		return () => {
			observer.disconnect();
			window.removeEventListener("resize", update);
			root.style.removeProperty("--header-height");
		};
	}, []);
	return (
		<header
			ref={headerRef}
			className="sticky top-0 z-50 [@media(max-height:500px)]:static border-b border-line bg-header backdrop-blur-md"
		>
			{/* Below 30rem the brand and actions can't share a row with the links,
			    so the links get the second row to themselves. */}
			<div className="page-wrap grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-1 px-3 py-1.5 min-[30rem]:py-0 sm:gap-x-6 sm:px-6">
				{brand}
				<nav
					aria-label="Main"
					className="col-span-3 row-start-2 flex flex-wrap items-center gap-0.5 min-[30rem]:col-span-1 min-[30rem]:col-start-2 min-[30rem]:row-start-1"
				>
					{links}
				</nav>
				<div className="col-start-3 row-start-1 flex items-center gap-1 xs:gap-1.5 sm:gap-2">
					{actions}
				</div>
			</div>
		</header>
	);
}
