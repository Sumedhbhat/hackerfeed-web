import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { DEFAULT_DIGEST_TIME } from "@hackerfeed/entity-state/notifications";
import { logger } from "@hackerfeed/runtime/logger";
import type { BatchItem } from "drizzle-orm/batch";
import {
	createNotificationRepository,
	type NotificationRepository,
} from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";
import {
	createWebPushSender,
	type PushSender,
	type VapidConfig,
} from "./web-push";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const INSTANT_WINDOW_MS = 2 * DAY_MS;
const SETTLE_MS = 2 * MINUTE_MS;
const RETENTION_MS = 90 * DAY_MS;
const CATCH_UP_AFTER_MS = 60 * MINUTE_MS;
export const DIGESTS_PER_RUN = 100;
const RETRY_AFTER_MS = 60 * MINUTE_MS;
export const PUSHES_PER_RUN = 40;

export type DeliveryOptions = {
	now?: Date;
	push?: PushSender;
	digestsPerRun?: number;
};

export type DeliveryResult = {
	instant: number;
	stories: number;
	digests: number;
	pushes: number;
};

type DueRow = Awaited<ReturnType<NotificationRepository["dueDigests"]>>[number];
type DueDigest = DueRow & { nextDigestAt: string; timeZone: string };

function planDigest(
	repository: NotificationRepository,
	settings: DueDigest,
	papers: { total: number; latestEdition: string | null } | undefined,
	now: Date,
) {
	const dueAt = settings.nextDigestAt;
	const catchUp = now.getTime() - Date.parse(dueAt) > CATCH_UP_AFTER_MS;
	const localDate = localDateAt(
		catchUp ? now : new Date(dueAt),
		settings.timeZone,
	);
	const sending = Boolean(papers && papers.total > 0 && papers.latestEdition);
	const next = nextDigestOccurrence(now, {
		digestTime: settings.digestTime ?? DEFAULT_DIGEST_TIME,
		timeZone: settings.timeZone,
		lastDigestDate: sending ? localDate : settings.lastDigestDate,
	});
	const id = sending ? crypto.randomUUID() : null;
	const statements = repository.digestStatements({
		appUserId: settings.appUserId,
		dueAt,
		nextDigestAt: next.at.toISOString(),
		digest:
			id && papers?.latestEdition
				? {
						id,
						dedupeKey: `daily_digest:${settings.timeZone}:${localDate}`,
						localDate,
						editionDate: papers.latestEdition,
						paperCount: papers.total,
						windowEnd: windowEndAt(now),
						createdAt: now.toISOString(),
					}
				: null,
	});
	return { id, statements };
}

const windowEndAt = (now: Date) =>
	new Date(now.getTime() - SETTLE_MS).toISOString();

async function deliverDigests(
	repository: NotificationRepository,
	now: Date,
	limit: number,
): Promise<string[]> {
	const due = (await repository.dueDigests(now.toISOString(), limit)).filter(
		(row): row is DueDigest =>
			row.nextDigestAt !== null && row.timeZone !== null,
	);
	if (due.length === 0) return [];
	if (due.length === limit)
		logger.warn("Daily digests are backed up; the rest wait for the next run", {
			limit,
		});

	const contents = await repository.digestContents(
		due.map((row) => row.appUserId),
		windowEndAt(now),
	);
	const statements: BatchItem<"sqlite">[] = [];
	const sent = new Map<string, string>();
	for (const settings of due) {
		try {
			const plan = planDigest(
				repository,
				settings,
				contents.get(settings.appUserId),
				now,
			);
			statements.push(...plan.statements);
			if (plan.id) sent.set(plan.id, settings.appUserId);
		} catch (error) {
			logger.error("Daily digest could not be scheduled", { error });
			statements.push(
				repository.postponeDigest(
					settings.appUserId,
					settings.nextDigestAt,
					new Date(now.getTime() + RETRY_AFTER_MS).toISOString(),
				),
			);
		}
	}

	await repository.completeDigests(statements);
	const inserted = await repository.existingNotificationIds([...sent.keys()]);
	return [...sent].filter(([id]) => inserted.has(id)).map(([, user]) => user);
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
		}
	}
	await repository.forgetPushEndpoints(gone);
	return sent;
}

export async function runNotificationDelivery(
	database: DatabaseContext,
	{
		now = new Date(),
		push,
		digestsPerRun = DIGESTS_PER_RUN,
	}: DeliveryOptions = {},
): Promise<DeliveryResult> {
	const repository = createNotificationRepository(database);
	const nowIso = now.toISOString();

	const instant = await repository.fanOutNewPapers(
		nowIso,
		new Date(now.getTime() - INSTANT_WINDOW_MS).toISOString(),
	);
	let stories: string[] = [];
	try {
		stories = await repository.fanOutStoryAlerts(
			nowIso,
			new Date(now.getTime() - INSTANT_WINDOW_MS).toISOString(),
		);
	} catch (error) {
		logger.error("Story alert notifications could not be created", { error });
	}
	const notified = new Set([...instant, ...stories]);

	const digested = await deliverDigests(repository, now, digestsPerRun);
	for (const appUserId of digested) notified.add(appUserId);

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
	return {
		instant: new Set(instant).size,
		stories: new Set(stories).size,
		digests: digested.length,
		pushes,
	};
}

export function pushSenderFrom(
	config: Partial<VapidConfig>,
): PushSender | undefined {
	const { publicKey, privateKey, subject } = config;
	if (!publicKey || !privateKey || !subject) return undefined;
	return createWebPushSender({ publicKey, privateKey, subject });
}
