import * as Cloudflare from "@alchemy.run/cloudflare";
import type { Input } from "alchemy/Input";
import * as Effect from "effect/Effect";

const DAY = 86_400_000;
const ROTATE_EVERY_DAYS = 30;
const LIFETIME_DAYS = 90;

export function rotation(now: Date) {
	const period = Math.floor(now.getTime() / (ROTATE_EVERY_DAYS * DAY));
	const start = period * ROTATE_EVERY_DAYS * DAY;
	return {
		period,
		expiresOn: new Date(start + LIFETIME_DAYS * DAY).toISOString(),
	};
}

// The period is part of the logical id, so the first deploy of a new period
// creates a fresh token and deletes the previous one once everything that
// reads it has been updated.
export const ciToken = (
	id: string,
	props: {
		name: string;
		policies: Input<Cloudflare.ApiToken.Policy[]>;
		now?: Date;
	},
) =>
	Effect.gen(function* () {
		const { period, expiresOn } = rotation(props.now ?? new Date());
		return yield* Cloudflare.ApiToken.AccountApiToken(`${id}-${period}`, {
			name: props.name,
			expiresOn,
			policies: props.policies,
		});
	});
