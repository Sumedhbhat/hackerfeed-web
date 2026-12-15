import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import type { StageConfig } from "../stages.ts";

// Built by `nx run api-database:build`: the .sql files without drizzle-kit's
// meta folder, which Alchemy rejects.
export const MIGRATIONS_DIR = "../packages/api/database/dist/migrations";

// Adopted by name. The first deploy copies Wrangler's applied migrations into
// Alchemy's own table; Wrangler's table is left as it was.
export const database = (stage: StageConfig) =>
	Cloudflare.D1.Database("Database", {
		name: stage.database,
		readReplication: { mode: "disabled" },
		migrations: MIGRATIONS_DIR,
	}).pipe(Alchemy.RemovalPolicy.protect());
