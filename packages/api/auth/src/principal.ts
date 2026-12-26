import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

/** Every reader's role until roles are stored in D1. WorkOS never assigns one. */
export const DEFAULT_ROLE = "base-user";

export type Role = typeof DEFAULT_ROLE;

export type Principal = {
	appUserId: string;
	workosUserId: string;
	role: Role;
};

export const resolvePrincipal = Effect.fn("resolvePrincipal")(function* (
	workosUserId: string,
) {
	const sql = yield* SqlClient;
	const find = sql<{
		id: string;
	}>`SELECT id FROM app_users WHERE workosUserId = ${workosUserId}`;

	let [appUser] = yield* find;
	if (!appUser) {
		yield* sql`INSERT INTO app_users ${sql.insert({ id: crypto.randomUUID(), workosUserId })} ON CONFLICT (workosUserId) DO NOTHING`;
		[appUser] = yield* find;
	}
	if (!appUser) return yield* Effect.die("The reader could not be created");

	return {
		appUserId: appUser.id,
		workosUserId,
		role: DEFAULT_ROLE,
	} satisfies Principal as Principal;
}, Effect.orDie);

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
