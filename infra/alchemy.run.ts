import * as Cloudflare from "@alchemy.run/cloudflare";
import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
import * as Output from "alchemy/Output";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ciToken } from "./src/ci-token.ts";

const repository = { owner: "Sumedhbhat", repository: "hackerfeed-web" };

export default Alchemy.Stack(
	"hackerfeed",
	{
		providers: Layer.mergeAll(Cloudflare.providers(), GitHub.providers()),
		state: Cloudflare.state(),
	},
	Effect.gen(function* () {
		// Adopted by name. Wrangler applies its migrations.
		const database = yield* Cloudflare.D1.Database("Database", {
			name: "hackerfeed",
			readReplication: { mode: "disabled" },
		}).pipe(Alchemy.RemovalPolicy.protect());

		const { accountId } = yield* yield* Cloudflare.CloudflareEnvironment;
		const account = `com.cloudflare.api.account.${accountId}`;

		// Every same-repo PR can read this one, so it reaches only the web
		// Worker: not the API, and not the state store's Worker. Editor can
		// still deploy that one Worker; Cloudflare has no upload-only role.
		const web = Cloudflare.Worker.lookup({ name: "hackerfeed-web" });
		const previewToken = yield* ciToken("PreviewToken", {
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
				]),
			),
		});
		yield* GitHub.Secret("PreviewTokenSecret", {
			...repository,
			environment: "preview",
			name: "CLOUDFLARE_API_TOKEN",
			value: previewToken.value,
		});

		// Read from state by the production job for migrations and deploys.
		const deployToken = yield* ciToken("DeployToken", {
			name: "hackerfeed-ci-deploy",
			policies: [
				{
					effect: "allow",
					permissionGroups: ["Workers Scripts Write", "D1 Write"],
					resources: { [account]: "*" },
				},
			],
		});

		return {
			databaseId: database.databaseId,
			databaseName: database.databaseName,
			deployToken: deployToken.value,
		};
	}),
);
