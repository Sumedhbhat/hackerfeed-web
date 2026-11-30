import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import type { FullConfig } from "@playwright/test";

/**
 * Downloads the Chromium this Playwright version drives, so a fresh clone runs
 * with no setup. Playwright skips the download when it already has that build.
 */
export default function installBrowser(config: FullConfig) {
	if (
		config.projects.some((project) => project.use.launchOptions?.executablePath)
	)
		return;
	const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
	execFileSync(process.execPath, [cli, "install", "chromium"], {
		stdio: "inherit",
	});
}
