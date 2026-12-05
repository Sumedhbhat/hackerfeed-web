import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		tags: [
			{
				name: "integration",
				description:
					"Runs against a local D1 and fakes for WorkOS and Hugging Face.",
				timeout: 60_000,
			},
		],
	},
});
