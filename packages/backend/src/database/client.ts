import "@tanstack/react-start/server-only";

import * as schema from "@hackerfeed/entity-state/tables";
import { type AnyD1Database, drizzle } from "drizzle-orm/d1";

export type D1DatabaseBinding = AnyD1Database;

export function createDatabaseContext(binding: D1DatabaseBinding) {
	return drizzle(binding, { schema });
}

export type DatabaseContext = ReturnType<typeof createDatabaseContext>;
