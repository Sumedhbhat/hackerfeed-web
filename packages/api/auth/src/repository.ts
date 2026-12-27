import { Effect, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

const decodeIds = Schema.decodeUnknownEffect(
	Schema.Array(Schema.Struct({ id: Schema.String })),
);

/** The app's own ID for a WorkOS user, created on their first request. */
export const findOrCreateAppUserId = Effect.fn("findOrCreateAppUserId")(
	function* (workosUserId: string) {
		const sql = yield* SqlClient;
		const find = Effect.flatMap(
			sql`SELECT id FROM app_users WHERE workosUserId = ${workosUserId}`,
			decodeIds,
		);

		let [appUser] = yield* find;
		if (!appUser) {
			yield* sql`INSERT INTO app_users ${sql.insert({ id: crypto.randomUUID(), workosUserId })} ON CONFLICT (workosUserId) DO NOTHING`;
			[appUser] = yield* find;
		}
		return appUser
			? appUser.id
			: yield* Effect.die("The reader could not be created");
	},
	Effect.orDie,
);
