import { DEFAULT_DIGEST_TIME } from "@hackerfeed/entity-state/notifications";
import { Clock, Context, Effect, Layer, Result } from "effect";
import { type DigestContents, NotificationRepository } from "./repository";
import { localDateAt, nextDigestOccurrence } from "./schedule";
import { WebPush } from "./web-push";

export { WebPush } from "./web-push";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const INSTANT_WINDOW_MS = 2 * DAY_MS;
const SETTLE_MS = 2 * MINUTE_MS;
const RETENTION_MS = 90 * DAY_MS;
const CATCH_UP_AFTER_MS = 60 * MINUTE_MS;
const DIGESTS_PER_RUN = 100;
const RETRY_AFTER_MS = 60 * MINUTE_MS;
const PUSHES_PER_RUN = 40;
const PUSH_CONCURRENCY = 6;

export type DeliveryResult = {
	instant: number;
	digests: number;
	pushes: number;
};

type DueDigest = Effect.Success<
	ReturnType<NotificationRepository["Service"]["dueDigests"]>
>[number];

const shift = (now: Date, milliseconds: number) =>
	new Date(now.getTime() + milliseconds).toISOString();

function planDigest(
	settings: DueDigest,
	papers: DigestContents | undefined,
	now: Date,
) {
	const { appUserId, timeZone, nextDigestAt: dueAt } = settings;
	const catchUp = now.getTime() - Date.parse(dueAt) > CATCH_UP_AFTER_MS;
	const localDate = localDateAt(catchUp ? now : new Date(dueAt), timeZone);
	const digest =
		papers && papers.total > 0 && papers.latestEdition
			? {
					id: crypto.randomUUID(),
					dedupeKey: `daily_digest:${timeZone}:${localDate}`,
					localDate,
					editionDate: papers.latestEdition,
					paperCount: papers.total,
					windowEnd: shift(now, -SETTLE_MS),
					createdAt: now.toISOString(),
				}
			: null;
	const next = nextDigestOccurrence(now, {
		digestTime: settings.digestTime ?? DEFAULT_DIGEST_TIME,
		timeZone,
		lastDigestDate: digest ? localDate : settings.lastDigestDate,
	});
	return { appUserId, dueAt, nextDigestAt: next.at.toISOString(), digest };
}

/** The recurring job: instant notifications, due digests and their pushes. Safe to rerun. */
export class NotificationDelivery extends Context.Service<
	NotificationDelivery,
	{
		run(options?: { digestsPerRun?: number }): Effect.Effect<DeliveryResult>;
	}
>()("@hackerfeed/api-features/NotificationDelivery") {
	static readonly layer = Layer.effect(
		NotificationDelivery,
		Effect.gen(function* () {
			const repository = yield* NotificationRepository;
			const push = yield* WebPush;

			const deliverDigests = Effect.fn("NotificationDelivery.deliverDigests")(
				function* (now: Date, limit: number) {
					const due = yield* repository.dueDigests(now.toISOString(), limit);
					if (due.length === 0) return [];
					if (due.length === limit)
						yield* Effect.logWarning(
							"Daily digests are backed up; the rest wait for the next run",
							{ limit },
						);

					const contents = yield* repository.digestContents(
						due.map(({ appUserId }) => appUserId),
						shift(now, -SETTLE_MS),
					);
					const plans = yield* Effect.forEach(due, (settings) => {
						const plan = Result.try(() =>
							planDigest(settings, contents.get(settings.appUserId), now),
						);
						if (Result.isSuccess(plan)) return Effect.succeed(plan.success);
						return Effect.as(
							Effect.logError("Daily digest could not be scheduled", {
								error: plan.failure,
							}),
							{
								appUserId: settings.appUserId,
								dueAt: settings.nextDigestAt,
								nextDigestAt: shift(now, RETRY_AFTER_MS),
								digest: null,
							},
						);
					});
					yield* repository.completeDigests(plans);

					const sent = plans.flatMap(({ appUserId, digest }) =>
						digest ? [{ appUserId, id: digest.id }] : [],
					);
					const inserted = yield* repository.existingNotificationIds(
						sent.map(({ id }) => id),
					);
					return sent
						.filter(({ id }) => inserted.has(id))
						.map(({ appUserId }) => appUserId);
				},
			);

			const sendPushes = Effect.fn("NotificationDelivery.sendPushes")(
				function* (appUserIds: string[]) {
					const endpoints = yield* repository.pushEndpointsFor(
						appUserIds,
						PUSHES_PER_RUN,
					);
					const results = yield* Effect.forEach(
						endpoints,
						(endpoint) =>
							push.send(endpoint).pipe(
								Effect.catchTag("PushFailed", ({ cause }) =>
									Effect.as(
										Effect.logWarning("Web push request failed", {
											error: cause,
										}),
										"failed" as const,
									),
								),
								Effect.map((result) => ({ endpoint, result })),
							),
						{ concurrency: PUSH_CONCURRENCY },
					);
					yield* repository.forgetPushEndpoints(
						results
							.filter(({ result }) => result === "gone")
							.map(({ endpoint }) => endpoint),
					);
					return results.filter(({ result }) => result === "sent").length;
				},
				Effect.catchCause((cause) =>
					Effect.as(Effect.logError("Web push delivery failed", cause), 0),
				),
			);

			return {
				run: Effect.fn("NotificationDelivery.run")(function* ({
					digestsPerRun = DIGESTS_PER_RUN,
				} = {}) {
					const now = new Date(yield* Clock.currentTimeMillis);

					const instant = yield* repository.fanOutNewPapers(
						now.toISOString(),
						shift(now, -INSTANT_WINDOW_MS),
					);
					const digested = yield* deliverDigests(now, digestsPerRun);
					yield* repository.deleteNotificationsBefore(
						shift(now, -RETENTION_MS),
					);

					const notified = [...new Set([...instant, ...digested])];
					return {
						instant: new Set(instant).size,
						digests: digested.length,
						pushes:
							push.enabled && notified.length > 0
								? yield* sendPushes(notified)
								: 0,
					};
				}),
			};
		}),
	).pipe(Layer.provide(NotificationRepository.layer));
}
