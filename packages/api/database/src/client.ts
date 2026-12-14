import * as schema from "@hackerfeed/entity-state/tables";
import {
	type AnyD1Database,
	type DrizzleD1Database,
	drizzle,
} from "drizzle-orm/d1";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

export type D1DatabaseBinding = AnyD1Database;

/**
 * The app's tables on D1 or the in-memory SQLite, limited to what both
 * answer alike: raw `all`/`get` on a `sql` template return objects on D1 but
 * arrays through sqlite-proxy, and D1 rejects `transaction`.
 */
export type DatabaseContext = Omit<
	BaseSQLiteDatabase<"async", unknown, typeof schema> &
		Pick<DrizzleD1Database<typeof schema>, "batch">,
	"all" | "get" | "transaction"
>;

export function createDatabaseContext(
	binding: D1DatabaseBinding,
): DatabaseContext {
	return drizzle(binding, { schema });
}
