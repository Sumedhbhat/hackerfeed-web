import { Clock, Duration, Effect } from "effect";

const SPEED = 100;

/**
 * A clock that stands at `now` and sleeps a hundred times faster than asked.
 * `sleeps` lists the waits that ran to their end, in milliseconds.
 */
export function createTestClock(now: Date) {
	const sleeps: number[] = [];
	const milliseconds = now.getTime();
	const nanoseconds = BigInt(milliseconds) * 1_000_000n;
	const clock: Clock.Clock = {
		currentTimeMillisUnsafe: () => milliseconds,
		currentTimeMillis: Effect.succeed(milliseconds),
		currentTimeNanosUnsafe: () => nanoseconds,
		currentTimeNanos: Effect.succeed(nanoseconds),
		monotonicTimeNanosUnsafe: () => nanoseconds,
		monotonicTimeNanos: Effect.succeed(nanoseconds),
		sleep: (duration) =>
			Effect.callback<void>((resume) => {
				const requested = Duration.toMillis(duration);
				const timer = setTimeout(() => {
					sleeps.push(requested);
					resume(Effect.void);
				}, requested / SPEED);
				return Effect.sync(() => clearTimeout(timer));
			}),
	};
	return { sleeps, use: Effect.provideService(Clock.Clock, clock) };
}
