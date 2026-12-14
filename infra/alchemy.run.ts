import * as Cloudflare from "@alchemy.run/cloudflare";
import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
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

		// Holds the one stored Cloudflare token, which runs this stack.
		yield* GitHub.Environment("ProductionEnvironment", {
			...repository,
			name: "production",
			reviewers: { users: ["Sumedhbhat"] },
			deploymentBranchPolicy: { customBranchPolicies: ["master"] },
		}).pipe(Alchemy.RemovalPolicy.protect());

		const preview = yield* GitHub.Environment("PreviewEnvironment", {
			...repository,
			name: "preview",
		}).pipe(Alchemy.RemovalPolicy.protect());

		// Every same-repo PR can read this one, so it only uploads Worker
		// versions. PRs never read state.
		const previewToken = yield* ciToken("PreviewToken", {
			name: "hackerfeed-ci-preview",
			permissions: ["Workers Scripts Write"],
		});
		yield* GitHub.Secret("PreviewTokenSecret", {
			...repository,
			environment: preview,
			name: "CLOUDFLARE_API_TOKEN",
			value: previewToken.value,
		});

		// Read from state by the production job for migrations and deploys.
		const deployToken = yield* ciToken("DeployToken", {
			name: "hackerfeed-ci-deploy",
			permissions: ["Workers Scripts Write", "D1 Write"],
		});

		return {
			databaseId: database.databaseId,
			databaseName: database.databaseName,
			deployToken: deployToken.value,
		};
	}),
);
