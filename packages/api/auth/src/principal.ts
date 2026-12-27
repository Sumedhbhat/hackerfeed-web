import { Context, Effect, Layer } from "effect";
import { findOrCreateAppUserId } from "./repository";

/** Every reader's role until roles are stored in D1. WorkOS never assigns one. */
export const DEFAULT_ROLE = "base-user";

export type Role = typeof DEFAULT_ROLE;

export type Principal = {
	appUserId: string;
	workosUserId: string;
	role: Role;
};

export const resolvePrincipal = (workosUserId: string) =>
	Effect.map(
		findOrCreateAppUserId(workosUserId),
		(appUserId): Principal => ({ appUserId, workosUserId, role: DEFAULT_ROLE }),
	);

/**
 * The reader the current request is for. Only a verified token (or the demo)
 * provides it, so a handler that needs it can't run for anyone else.
 */
export class CurrentReader extends Context.Service<CurrentReader, Principal>()(
	"@hackerfeed/api-auth/CurrentReader",
) {
	static readonly layer = (workosUserId: string) =>
		Layer.effect(CurrentReader, resolvePrincipal(workosUserId));
}
