import { Effect, Layer } from "effect";
import { HttpEffect } from "effect/http";
import { SqlClient } from "effect/sql/SqlClient";
import { buildOnce } from "./build-once";
import { answerCalls, rpcServices } from "./rpc";

export { createInMemoryDatabase } from "@hackerfeed/api-database/in-memory";

/** The API over `database` with `workosUserId` always signed in, as a `fetch`. */
export const createInMemoryApi = (
	database: SqlClient,
	workosUserId: string,
): ((request: Request) => Promise<Response>) =>
	HttpEffect.toWebHandler(
		Effect.provideContext(
			answerCalls(workosUserId),
			buildOnce(
				Layer.provideMerge(rpcServices, Layer.succeed(SqlClient, database)),
			),
		),
	);
