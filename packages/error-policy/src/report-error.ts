import { type LogContext, logger } from "@hackerfeed/runtime/logger";
import { classifyApiError } from "./classify";
import { getServerTraceId } from "./server-trace";

export { ApiError, type ApiFailure, classifyApiError } from "./classify";
export { getServerTraceId } from "./server-trace";

/** What the user was doing when it failed; picks the fallback message. */
export type FailedAction = "load" | "save" | "remove";

/** A failure ready to show: a human message plus the IDs to look it up. */
export type ErrorNotice = {
	id: string;
	message: string;
	/** The Worker's trace, when the failing request reached it. */
	serverTraceId?: string;
	/** The browser trace the error was logged in. */
	clientTraceId?: string;
};

const FALLBACK_MESSAGES: Record<FailedAction, string> = {
	load: "Sorry, we couldn't load this.",
	save: "Sorry, we couldn't save this.",
	remove: "Sorry, we couldn't remove this.",
};

const NETWORK_MESSAGE =
	"Couldn't reach HackerFeed. Check your connection and try again.";

/** What to tell the reader when the API turns a request away; other statuses use the action's fallback. */
const STATUS_MESSAGES: Record<number, string> = {
	401: "Your session expired. Sign in again to continue.",
	429: "Too many requests. Wait a moment, then try again.",
};

/**
 * Turns any thrown value into a sentence a user can read. The error's own
 * text never reaches the reader; it goes to the log.
 */
export function toUserMessage(
	error: unknown,
	action: FailedAction,
	fallback = FALLBACK_MESSAGES[action],
): string {
	const failure = classifyApiError(error);
	if (failure.kind === "network") return NETWORK_MESSAGE;
	if (failure.kind === "http")
		return STATUS_MESSAGES[failure.status] ?? fallback;
	return fallback;
}

type NoticeListener = (notice: ErrorNotice) => void;

const listeners = new Set<NoticeListener>();

/** Subscribes the notification UI; returns the unsubscribe function. */
export function onErrorNotice(listener: NoticeListener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

let nextNoticeId = 0;

export type ReportErrorOptions = Omit<LogContext, "error"> & {
	action: FailedAction;
	/** Replaces the generic fallback for this action. */
	message?: string;
	/** Log only, for errors the screen already shows. Defaults to true. */
	notify?: boolean;
};

/**
 * The one place a handled failure goes: logs it to Sentry, works out what to
 * tell the user, and raises a notification with the trace IDs.
 */
export function reportError(
	logMessage: string,
	error: unknown,
	{ action, message, notify = true, ...context }: ReportErrorOptions,
): ErrorNotice {
	const serverTraceId = getServerTraceId(error);
	const clientTraceId = logger.error(logMessage, {
		...context,
		error,
		serverTraceId,
	});
	nextNoticeId += 1;
	const notice: ErrorNotice = {
		id: `error-${nextNoticeId}`,
		message: toUserMessage(error, action, message),
		serverTraceId,
		clientTraceId,
	};
	if (notify) {
		for (const listener of listeners) listener(notice);
	}
	return notice;
}
