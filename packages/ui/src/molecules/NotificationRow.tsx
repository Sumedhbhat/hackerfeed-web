import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconBadge } from "../atoms/IconBadge";
import { readingCardClassName } from "../atoms/ReadingList";

export function NotificationRow({
	icon,
	title,
	meta,
	actions,
	unread = false,
}: {
	icon: LucideIcon;
	title: ReactNode;
	meta: ReactNode;
	actions?: ReactNode;
	unread?: boolean;
}) {
	return (
		<li
			className={`${readingCardClassName()} flex items-start gap-3 p-4 transition-colors hover:border-field-line sm:gap-4 sm:p-5`}
		>
			<IconBadge icon={icon} tone={unread ? "accent" : "soft"} size={19} />
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				{title}
				{meta}
				{actions ? (
					<div className="relative z-10 -ml-1.5 flex flex-wrap items-center gap-1 pt-1">
						{actions}
					</div>
				) : null}
			</div>
			{unread ? (
				<span className="mt-1.5 flex shrink-0 items-center">
					<span
						aria-hidden="true"
						className="size-2.5 rounded-full bg-accent forced-colors:bg-[Highlight]"
					/>
					<span className="sr-only">Unread</span>
				</span>
			) : null}
		</li>
	);
}
