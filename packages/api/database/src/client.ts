import { D1Client } from "@effect/sql-d1";
import { Layer } from "effect";
import type { SqlClient } from "effect/sql/SqlClient";

export type D1DatabaseBinding = D1Client.D1ClientConfig["db"];

/**
 * `SqlClient` over D1. Write a set of statements with `sql.batch`, which D1
 * runs all-or-nothing; it rejects `sql.withTransaction`.
 */
export const layerD1 = (db: D1DatabaseBinding): Layer.Layer<SqlClient> =>
	D1Client.layer({ db }).pipe(Layer.orDie);
