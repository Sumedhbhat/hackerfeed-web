import { ArrowUp, Bookmark, type LucideIcon, Undo2, X } from "lucide-react";
import {
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	useRef,
	useState,
} from "react";
import { Icon } from "../atoms/Icon";

export type SwipeDirection = "left" | "right" | "up";

export type SwipeDeckCard = {
	key: string;
	/** Read out for the card and in the announcement after a swipe. */
	label: string;
	content: ReactNode;
};

type Leaving = {
	id: number;
	card: SwipeDeckCard;
	direction: SwipeDirection;
	offset: CSSProperties;
};

const SIDE_DISTANCE = 110;
const UP_DISTANCE = 90;
const FLICK_SPEED = 0.6;
const FLICK_WINDOW_MS = 100;
const STACK = 3;

const ACTIONS: Record<
	SwipeDirection,
	{ icon: LucideIcon; stamp: string; button: string; size: number }
> = {
	left: {
		icon: X,
		stamp: "left-5 -rotate-12 border-danger text-danger",
		button:
			"h-14 w-14 text-danger hover:border-danger hover:bg-muted sm:h-16 sm:w-16",
		size: 26,
	},
	up: {
		icon: ArrowUp,
		stamp: "left-1/2 -translate-x-1/2 border-accent text-accent-strong",
		button:
			"h-12 w-12 text-accent-strong hover:border-accent hover:bg-accent-tint sm:h-13 sm:w-13",
		size: 22,
	},
	right: {
		icon: Bookmark,
		stamp: "right-5 rotate-12 border-bookmark text-bookmark",
		button:
			"h-14 w-14 text-bookmark hover:border-bookmark hover:bg-bookmark-tint sm:h-16 sm:w-16",
		size: 24,
	},
};

const STAMP_OPACITY = {
	left: "opacity-(--skip)",
	right: "opacity-(--save)",
	up: "opacity-(--read)",
} as const;

const KEYS: Record<string, SwipeDirection> = {
	ArrowLeft: "left",
	ArrowRight: "right",
	ArrowUp: "up",
};

function intentOf(dx: number, dy: number) {
	return {
		left: Math.min(1, Math.max(0, -dx / SIDE_DISTANCE)),
		right: Math.min(1, Math.max(0, dx / SIDE_DISTANCE)),
		up: -dy > Math.abs(dx) ? Math.min(1, Math.max(0, -dy / UP_DISTANCE)) : 0,
	};
}

function offsetStyle(dx: number, dy: number): CSSProperties {
	const intent = intentOf(dx, dy);
	return {
		"--dx": dx,
		"--dy": dy,
		"--skip": intent.left,
		"--save": intent.right,
		"--read": intent.up,
	} as CSSProperties;
}

function CardFace({
	card,
	actions,
}: {
	card: SwipeDeckCard;
	actions: Record<SwipeDirection, string>;
}) {
	return (
		<>
			{card.content}
			{(["left", "up", "right"] as const).map((direction) => (
				<span
					key={direction}
					aria-hidden="true"
					className={`pointer-events-none absolute top-6 rounded-lg border-[3px] bg-surface/85 px-3 py-1 text-lg font-bold tracking-widest uppercase ${ACTIONS[direction].stamp} ${STAMP_OPACITY[direction]}`}
				>
					{actions[direction]}
				</span>
			))}
		</>
	);
}

const CARD_CLASSES =
	"swipe-card absolute inset-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-(--shadow-popup) select-none";

export function SwipeDeck({
	cards,
	onSwipe,
	actions,
	hint,
	undo,
	empty,
	"aria-label": ariaLabel,
}: {
	cards: SwipeDeckCard[];
	onSwipe: (key: string, direction: SwipeDirection) => void;
	/** Short verb for each swipe, shown on the stamp and its button. */
	actions: Record<SwipeDirection, string>;
	hint: ReactNode;
	undo?: { label: string; onUndo: () => void };
	/** Shown in place of the deck once every card is gone. */
	empty: ReactNode;
	"aria-label": string;
}) {
	const deckRef = useRef<HTMLElement>(null);
	const topRef = useRef<HTMLElement>(null);
	const drag = useRef<{
		card: string;
		pointerId: number;
		x: number;
		y: number;
		dx: number;
		dy: number;
		time: number;
		speed: number;
	} | null>(null);
	const nextId = useRef(0);
	const [leaving, setLeaving] = useState<Leaving[]>([]);
	const [announcement, setAnnouncement] = useState("");
	const top = cards[0];

	function setPull(dx: number, dy: number, dragging: boolean) {
		const deck = deckRef.current;
		if (!deck) return;
		const pull = Math.min(1, Math.max(Math.abs(dx), -dy, 0) / SIDE_DISTANCE);
		deck.style.setProperty("--pull", String(pull));
		deck.toggleAttribute("data-dragging", dragging);
	}

	function moveTop(dx: number, dy: number, dragging: boolean) {
		const card = topRef.current;
		if (card) {
			for (const [name, value] of Object.entries(offsetStyle(dx, dy))) {
				card.style.setProperty(name, String(value));
			}
		}
		setPull(dx, dy, dragging);
	}

	function swipe(direction: SwipeDirection, dx = 0, dy = 0) {
		if (!top) return;
		const id = nextId.current++;
		setLeaving((current) => [
			...current.slice(-STACK),
			{ id, card: top, direction, offset: offsetStyle(dx, dy) },
		]);
		setAnnouncement(`${actions[direction]}: ${top.label}`);
		setPull(0, 0, false);
		drag.current = null;
		onSwipe(top.key, direction);
	}

	function onPointerDown(event: PointerEvent<HTMLElement>) {
		if (event.button !== 0 || !top) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		drag.current = {
			card: top.key,
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			dx: 0,
			dy: 0,
			time: event.timeStamp,
			speed: 0,
		};
	}

	function dragOf(event: PointerEvent<HTMLElement>) {
		const current = drag.current;
		if (!current || current.pointerId !== event.pointerId) return null;
		if (current.card === top?.key) return current;
		drag.current = null;
		setPull(0, 0, false);
		return null;
	}

	function onPointerMove(event: PointerEvent<HTMLElement>) {
		const current = dragOf(event);
		if (!current) return;
		const dx = event.clientX - current.x;
		const dy = event.clientY - current.y;
		const elapsed = Math.max(1, event.timeStamp - current.time);
		current.speed = (dx - current.dx) / elapsed;
		current.dx = dx;
		current.dy = dy;
		current.time = event.timeStamp;
		moveTop(dx, dy, true);
	}

	function onPointerUp(event: PointerEvent<HTMLElement>) {
		const current = dragOf(event);
		if (!current) return;
		const { dx, dy } = current;
		const speed =
			event.timeStamp - current.time > FLICK_WINDOW_MS ? 0 : current.speed;
		drag.current = null;
		const intent = intentOf(dx, dy);
		if (intent.up >= 1) return swipe("up", dx, dy);
		if (intent.right >= 1 || (dx > 40 && speed > FLICK_SPEED))
			return swipe("right", dx, dy);
		if (intent.left >= 1 || (dx < -40 && speed < -FLICK_SPEED))
			return swipe("left", dx, dy);
		moveTop(0, 0, false);
	}

	function onKeyDown(event: KeyboardEvent<HTMLElement>) {
		const direction = KEYS[event.key];
		if (!direction || !top) return;
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		if (event.repeat) return;
		swipe(direction);
	}

	return (
		<div className="mx-auto flex w-full max-w-md flex-col items-center gap-5">
			<section
				ref={deckRef}
				aria-label={ariaLabel}
				tabIndex={top ? 0 : -1}
				onKeyDown={onKeyDown}
				className="swipe-deck relative h-[min(28rem,54svh)] w-full rounded-2xl focus-visible:outline-offset-4"
			>
				{!top && leaving.length === 0 ? empty : null}
				{cards
					.slice(0, STACK)
					.map((card, depth) => (
						<article
							key={card.key}
							ref={depth === 0 ? topRef : undefined}
							data-depth={depth}
							aria-hidden={depth > 0 || undefined}
							aria-label={card.label}
							style={{ zIndex: STACK - depth }}
							className={`${CARD_CLASSES} ${depth === 0 ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
							onPointerDown={depth === 0 ? onPointerDown : undefined}
							onPointerMove={depth === 0 ? onPointerMove : undefined}
							onPointerUp={depth === 0 ? onPointerUp : undefined}
							onPointerCancel={
								depth === 0 ? () => moveTop(0, 0, false) : undefined
							}
						>
							<CardFace card={card} actions={actions} />
						</article>
					))
					.reverse()}
				{leaving.map(({ id, card, direction, offset }) => (
					<div
						key={id}
						aria-hidden="true"
						data-leaving={direction}
						style={{ ...offset, zIndex: STACK + 1 }}
						className={`${CARD_CLASSES} pointer-events-none`}
						onAnimationEnd={() =>
							setLeaving((current) => current.filter((l) => l.id !== id))
						}
					>
						<CardFace card={card} actions={actions} />
					</div>
				))}
			</section>

			<div className="flex items-center justify-center gap-5 pt-2">
				{(["left", "up", "right"] as const).map((direction) => (
					<button
						key={direction}
						type="button"
						disabled={!top}
						onClick={() => swipe(direction)}
						aria-label={`${actions[direction]}${top ? `: ${top.label}` : ""}`}
						className={`inline-flex cursor-pointer items-center justify-center rounded-full border border-muted-line bg-surface shadow-(--shadow-raised) transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${ACTIONS[direction].button}`}
					>
						<Icon
							icon={ACTIONS[direction].icon}
							size={ACTIONS[direction].size}
						/>
					</button>
				))}
			</div>

			<div className="flex min-h-9 flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-meta text-ink-faint">
				<span>{hint}</span>
				{undo ? (
					<button
						type="button"
						onClick={undo.onUndo}
						className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md px-2 font-medium text-ink-soft hover:bg-muted hover:text-ink"
					>
						<Icon icon={Undo2} size={14} />
						{undo.label}
					</button>
				) : null}
			</div>

			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
		</div>
	);
}
