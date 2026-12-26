/// <reference path="./import-meta-glob.d.ts" />
/**
 * Every migration's SQL, in the order D1 applies them, for the in-memory
 * database. Only Vite builds (the demo, Vitest) can import this.
 */
export const migrations: string[] = Object.entries(
	import.meta.glob<string>("../migrations/*.sql", {
		query: "?raw",
		import: "default",
		eager: true,
	}),
)
	.sort(([a], [b]) => a.localeCompare(b))
	.map(([, sql]) => sql);
