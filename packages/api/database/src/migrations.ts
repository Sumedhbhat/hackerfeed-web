/// <reference path="./import-meta-glob.d.ts" />
/**
 * Every migration's SQL, in the order D1 applies them. Only Vite builds can
 * import this; the demo uses it to create its in-memory database.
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
