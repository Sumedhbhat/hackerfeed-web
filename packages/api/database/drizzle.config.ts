import { relative, resolve } from "node:path";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
	dialect: "sqlite",
	migrations: {
		prefix: "timestamp",
	},
	// Drizzle Kit expects the output path relative to the invocation directory.
	out: relative(process.cwd(), resolve(__dirname, "migrations")),
	schema: resolve(__dirname, "../../entity-state/src/tables.ts"),
});
