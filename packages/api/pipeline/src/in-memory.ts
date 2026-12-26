import { CurrentReader } from "@hackerfeed/api-auth";
import { Effect, Layer } from "effect";
import { HttpEffect } from "effect/http";
import { SqlClient } from "effect/sql/SqlClient";
import { answerCalls } from "./rpc";

export { createInMemoryDatabase } from "@hackerfeed/api-database/in-memory";

/** The API over `database` with `workosUserId` always signed in, as a `fetch`. */
export const createInMemoryApi = (
	database: SqlClient,
	workosUserId: string,
): ((request: Request) => Promise<Response>) =>
	HttpEffect.toWebHandler(
		answerCalls(CurrentReader.layer(workosUserId)).pipe(
			Effect.provide(Layer.succeed(SqlClient, database)),
		),
	);
