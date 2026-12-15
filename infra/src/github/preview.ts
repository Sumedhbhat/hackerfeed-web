import * as Cloudflare from "@alchemy.run/cloudflare";
import * as GitHub from "@alchemy.run/github";
import * as Output from "alchemy/Output";
import * as Effect from "effect/Effect";
import { ciToken } from "../cloudflare/ci-token.ts";
import { stages } from "../stages.ts";
import { repository } from "./repository.ts";

// Pull requests upload versions of the dev web Worker, never production's.
// Individual Workers Editor is the narrowest role that can upload one; Alchemy
// also lists the account's scripts to find the Worker's id, which needs read
// access to all of them. Only master's Upload preview job holds this token.
export const previewToken = (environment: GitHub.Environment) =>
	Effect.gen(function* () {
		const { accountId } = yield* yield* Cloudflare.CloudflareEnvironment;
		const account = `com.cloudflare.api.account.${accountId}`;
		const web = Cloudflare.Worker.lookup({ name: stages.dev.workers.web });
		const token = yield* ciToken("PreviewToken", {
			name: "hackerfeed-ci-preview",
			policies: web.workerId.pipe(
				Output.map((workerId) => [
					{
						effect: "allow" as const,
						permissionGroups: ["Individual Workers Editor" as const],
						resources: {
							[account]: {
								[`com.cloudflare.edge.worker.script.${workerId}`]: "*",
							},
						},
					},
					{
						effect: "allow" as const,
						permissionGroups: ["Workers Scripts Read" as const],
						resources: { [account]: "*" },
					},
				]),
			),
		});
		yield* GitHub.Secret("PreviewTokenSecret", {
			...repository,
			environment,
			name: "CLOUDFLARE_API_TOKEN",
			value: token.value,
		});
	});
