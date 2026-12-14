import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Output from "alchemy/Output";
import { localState } from "alchemy/State/LocalState";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import { WEB_ASSETS } from "./src/cloudflare/workers.ts";
import { stages, workersDev } from "./src/stages.ts";

// Runs on pull requests with the preview token only. State stays on the
// runner: an uploaded version is immutable, so there is nothing to update or
// tear down later.
export default Alchemy.Stack(
	"hackerfeed-preview",
	{ providers: Cloudflare.providers(), state: localState() },
	Effect.gen(function* () {
		const pr = yield* Config.Int("PR_NUMBER");
		const sha = yield* Config.String("HEAD_SHA");
		const version = yield* Cloudflare.Worker("Preview", {
			assets: {
				directory: WEB_ASSETS,
				config: { notFoundHandling: "single-page-application" },
			},
			compatibility: { date: "2025-09-02" },
			version: {
				parent: stages.dev.workers.web,
				alias: `pr-${pr}`,
				message: `PR #${pr} @ ${sha}`,
				tag: sha,
			},
		});
		return {
			aliasUrl: version.url,
			versionUrl: version.versionId.pipe(
				Output.map(
					(id) =>
						id && workersDev(`${id.slice(0, 8)}-${stages.dev.workers.web}`),
				),
			),
		};
	}),
);
