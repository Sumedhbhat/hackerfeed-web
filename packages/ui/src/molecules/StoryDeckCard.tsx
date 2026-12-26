import { Bookmark, Eye } from "lucide-react";
import { Icon } from "../atoms/Icon";

function Stat({ value, label }: { value: string; label: string }) {
	return (
		<div className="flex flex-col">
			<span className="text-xl font-semibold text-ink tabular-nums">
				{value}
			</span>
			<span className="text-meta text-ink-faint">{label}</span>
		</div>
	);
}

/** One story as a full card in the swipe deck. */
export function StoryDeckCard({
	rank,
	total,
	kind,
	title,
	domain,
	excerpt,
	score,
	comments,
	age,
	by,
	saved,
	viewed,
}: {
	rank: number;
	total: number;
	kind: string | null;
	title: string;
	domain: string;
	excerpt: string | null;
	score: number;
	comments: number;
	age: string;
	by: string | null;
	saved: boolean;
	viewed: string | null;
}) {
	return (
		<div
			className={`relative flex h-full flex-col gap-4 p-6 sm:p-7 ${saved ? "bg-bookmark-tint" : ""}`}
		>
			<div className="relative flex items-center justify-between gap-3">
				<span className="min-w-0 truncate rounded-full bg-muted px-3 py-1 text-meta font-medium text-ink-soft">
					{domain}
				</span>
				<span className="shrink-0 text-meta text-ink-faint tabular-nums">
					#{rank} of {total}
				</span>
			</div>

			<div className="relative flex min-h-0 flex-1 flex-col justify-center gap-3">
				{kind ? (
					<span className="text-sm font-semibold tracking-wide text-accent-strong uppercase">
						{kind}
					</span>
				) : null}
				<h2 className="m-0 line-clamp-5 text-headline-sm font-semibold text-balance text-ink sm:text-headline">
					{title}
				</h2>
				{excerpt ? (
					<p className="m-0 line-clamp-4 text-read text-ink-soft">{excerpt}</p>
				) : null}
			</div>

			<div className="relative flex flex-col gap-3">
				<div className="grid grid-cols-3 gap-3 border-t border-line pt-4">
					<Stat value={String(score)} label="points" />
					<Stat value={String(comments)} label="comments" />
					<Stat value={age} label="posted" />
				</div>
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-faint">
					{by ? <span>by {by}</span> : null}
					{viewed ? (
						<span className="inline-flex items-center gap-1">
							<Icon icon={Eye} size={14} />
							Viewed {viewed.toLowerCase()}
						</span>
					) : null}
					{saved ? (
						<span className="inline-flex items-center gap-1 font-medium text-bookmark">
							<Icon icon={Bookmark} size={14} filled />
							Already saved
						</span>
					) : null}
				</div>
			</div>
		</div>
	);
}
