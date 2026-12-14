import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

const DAY = 86_400_000;
const ROTATE_EVERY_DAYS = 30;
const LIFETIME_DAYS = 90;

export type PermissionGroup =
	Cloudflare.ApiToken.Policy["permissionGroups"][number];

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
	props: { name: string; permissions: PermissionGroup[]; now?: Date },
) =>
	Effect.gen(function* () {
		const { accountId } = yield* yield* Cloudflare.CloudflareEnvironment;
		const { period, expiresOn } = rotation(props.now ?? new Date());
		return yield* Cloudflare.ApiToken.AccountApiToken(`${id}-${period}`, {
			name: props.name,
			expiresOn,
			policies: [
				{
					effect: "allow",
					permissionGroups: props.permissions,
					resources: { [`com.cloudflare.api.account.${accountId}`]: "*" },
				},
			],
		});
	});
