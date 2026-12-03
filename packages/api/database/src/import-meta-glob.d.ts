// Vite's import.meta.glob, as migrations.ts uses it. This library doesn't
// depend on Vite; only the web app's demo build imports that module.
interface ImportMeta {
	glob<T>(
		pattern: string,
		options: { query: "?raw"; import: "default"; eager: true },
	): Record<string, T>;
}
