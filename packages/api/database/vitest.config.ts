import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		tags: [
			{
				name: "integration",
				description: "Runs against a local D1 and the in-memory SQLite.",
				timeout: 60_000,
			},
		],
	},
});
