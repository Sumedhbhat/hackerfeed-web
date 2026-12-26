import { storyViewedActions } from "@hackerfeed/entity-state/activity";
import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { readerActivityEvents } from "../activity/events";
import { DateFromTimestamp } from "../activity/last-viewed";

const readingActions = [...storyViewedActions, "paper.read"];
const pageSize = 1000;

const decodeReads = Schema.decodeUnknownEffect(
	Schema.Array(
		Schema.Struct({
			id: Schema.Int,
			occurredAt: DateFromTimestamp,
			storyId: Schema.NullOr(Schema.String),
			paperId: Schema.NullOr(Schema.String),
		}),
	),
);
type Read = Effect.Success<ReturnType<typeof decodeReads>>[number];

export class ReadingActivityRepository extends Context.Service<
	ReadingActivityRepository,
	{
		/** Every read, oldest first, passed to `onRead` a page at a time. */
		forEachRead(
			appUserId: string,
			onRead: (read: Read) => void,
		): Effect.Effect<void>;
	}
>()("@hackerfeed/api-features/ReadingActivityRepository") {
	static readonly layer = Layer.effect(
		ReadingActivityRepository,
		Effect.gen(function* () {
			const sql = yield* SqlClient;

			const forEachRead = Effect.fn("ReadingActivityRepository.forEachRead")(
				function* (appUserId: string, onRead: (read: Read) => void) {
					let after = sql`1 = 1`;
					for (;;) {
						const rows = yield* sql<{ id: number; occurredAt: string }>`
							SELECT id, occurredAt, storyId, paperId
							FROM ${readerActivityEvents(sql, appUserId)}
							WHERE ${sql.in("action", readingActions)} AND ${after}
							ORDER BY occurredAt, id
							LIMIT ${pageSize}`;
						for (const read of yield* decodeReads(rows)) onRead(read);

						const last = rows.at(-1);
						if (!last || rows.length < pageSize) return;
						after = sql`(occurredAt, id) > (${last.occurredAt}, ${last.id})`;
					}
				},
				Effect.orDie,
			);

			return { forEachRead };
		}),
	);
}
