import * as schema from "@hackerfeed/entity-state/tables";
import {
	type AnyD1Database,
	type DrizzleD1Database,
	drizzle,
} from "drizzle-orm/d1";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

export type D1DatabaseBinding = AnyD1Database;

/** Any async SQLite database with the app's tables: D1, or the demo's in-memory copy. */
export type DatabaseContext = BaseSQLiteDatabase<
	"async",
	unknown,
	typeof schema
> &
	Pick<DrizzleD1Database<typeof schema>, "batch">;

export function createDatabaseContext(
	binding: D1DatabaseBinding,
): DatabaseContext {
	return drizzle(binding, { schema });
}
