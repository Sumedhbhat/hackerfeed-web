import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { logger } from "@hackerfeed/runtime/logger";
import {
	createNotificationRepository,
	type NotificationRepository,
	type NotificationSettingsRow,
} from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";
import {
	createWebPushSender,
	type PushSender,
	type VapidConfig,
} from "./web-push";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Ingestion runs older than this no longer notify (the job was down that long). */
const INSTANT_WINDOW_MS = 2 * DAY_MS;
/**
 * A digest covers papers stored at least this long ago, so an ingestion still
 * committing as the digest goes out lands in the next digest, not in neither.
 */
const SETTLE_MS = 2 * MINUTE_MS;
const RETENTION_MS = 90 * DAY_MS;
/** Later than this, the job was down and a digest is a catch-up. */
const CATCH_UP_AFTER_MS = 60 * MINUTE_MS;
/** Keeps one run inside the free plan's 50 D1 queries and 50 subrequests; the rest wait for the next run. */
export const DIGESTS_PER_RUN = 15;
/**
 * Pushes are a best-effort nudge: browsers past this cap in a run get no push
 * for that notification (it is still in their inbox) and are not retried.
 */
export const PUSHES_PER_RUN = 40;

export type DeliveryOptions = {
	now?: Date;
	push?: PushSender;
};

export type DeliveryResult = {
	instant: number;
	digests: number;
	pushes: number;
};

async function deliverDigest(
	repository: NotificationRepository,
	settings: NotificationSettingsRow,
	now: Date,
): Promise<boolean> {
	const dueAt = settings.nextDigestAt;
	if (!dueAt) return false;
	// A catch-up counts as the day it is sent, so that day's own digest
	// doesn't follow an hour later. A few minutes late, it is still its own day's.
	const catchUp = now.getTime() - Date.parse(dueAt) > CATCH_UP_AFTER_MS;
	const localDate = localDateAt(
		catchUp ? now : new Date(dueAt),
		settings.timeZone,
	);
	const windowEnd = new Date(now.getTime() - SETTLE_MS).toISOString();
	const papers = settings.digestCursor
		? await repository.papersStoredBetween(settings.digestCursor, windowEnd)
		: { total: 0, latestEdition: null };
	const next = nextDigestOccurrence(now, {
		digestTime: settings.digestTime,
		timeZone: settings.timeZone,
		lastDigestDate: papers.total > 0 ? localDate : settings.lastDigestDate,
	});

	return repository.completeDigest({
		appUserId: settings.appUserId,
		dueAt,
		nextDigestAt: next.at.toISOString(),
		digest:
			papers.total > 0 && papers.latestEdition
				? {
						localDate,
						editionDate: papers.latestEdition,
						paperCount: papers.total,
						windowEnd,
						createdAt: now.toISOString(),
					}
				: null,
	});
}

async function sendPushes(
	repository: NotificationRepository,
	push: PushSender,
	appUserIds: string[],
): Promise<number> {
	const endpoints = (await repository.pushEndpointsFor(appUserIds)).slice(
		0,
		PUSHES_PER_RUN,
	);
	const results = await Promise.allSettled(endpoints.map(push));
	let sent = 0;
	const gone: string[] = [];
	for (const [index, result] of results.entries()) {
		const endpoint = endpoints[index];
		if (!endpoint) continue;
		if (result.status === "rejected") {
			logger.warn("Web push request failed", { error: result.reason });
		} else if (result.value === "sent") {
			sent++;
		} else if (result.value === "gone") {
			gone.push(endpoint);
		} else {
			logger.warn("Web push service refused a notification");
		}
	}
	await repository.forgetPushEndpoints(gone);
	return sent;
}

/**
 * The notification job, run every few minutes by the API Worker's cron and
 * right after each ingestion. Safe to run any number of times, or
 * concurrently: every notification has a per-reader dedupe key, and a
 * digest is claimed by moving its reader's schedule on in the same
 * transaction. A run that fails or never happens is caught up by the next.
 *
 * In-app notifications are the record; a push to the reader's browsers is a
 * best-effort nudge and is not retried.
 */
export async function runNotificationDelivery(
	database: DatabaseContext,
	{ now = new Date(), push }: DeliveryOptions = {},
): Promise<DeliveryResult> {
	const repository = createNotificationRepository(database);
	const nowIso = now.toISOString();

	const instant = await repository.fanOutNewPapers(
		nowIso,
		new Date(now.getTime() - INSTANT_WINDOW_MS).toISOString(),
	);
	const notified = new Set(instant);

	let digests = 0;
	for (const settings of await repository.dueDigests(nowIso, DIGESTS_PER_RUN)) {
		try {
			if (await deliverDigest(repository, settings, now)) {
				digests++;
				notified.add(settings.appUserId);
			}
		} catch (error) {
			logger.error("Daily digest delivery failed", { error });
		}
	}

	await repository.deleteNotificationsBefore(
		new Date(now.getTime() - RETENTION_MS).toISOString(),
	);

	let pushes = 0;
	if (push && notified.size > 0) {
		try {
			pushes = await sendPushes(repository, push, [...notified]);
		} catch (error) {
			logger.error("Web push delivery failed", { error });
		}
	}
	return { instant: new Set(instant).size, digests, pushes };
}

/** A push sender when all three VAPID values are set; otherwise in-app only. */
export function pushSenderFrom(
	config: Partial<VapidConfig>,
): PushSender | undefined {
	const { publicKey, privateKey, subject } = config;
	if (!publicKey || !privateKey || !subject) return undefined;
	return createWebPushSender({ publicKey, privateKey, subject });
}
