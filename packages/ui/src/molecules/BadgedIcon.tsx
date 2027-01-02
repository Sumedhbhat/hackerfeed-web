import type { ReactNode } from "react";

export function BadgedIcon({
	count,
	children,
}: {
	count: number;
	children: ReactNode;
}) {
	return (
		<span className="relative inline-flex">
			{children}
			{count > 0 ? (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute -top-1 -right-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[0.6875rem] leading-none font-semibold tabular-nums text-on-accent ring-2 ring-surface forced-colors:border forced-colors:border-[CanvasText]"
				>
					{count > 9 ? "9+" : count}
				</span>
			) : null}
		</span>
	);
}
