import * as Cloudflare from "@alchemy.run/cloudflare";
import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import people from "./people.json" with { type: "json" };
import { checkPeople, collaborators } from "./src/github/people.ts";
import { previewToken } from "./src/github/preview.ts";
import { environments, masterRuleset } from "./src/github/repository.ts";

export default Alchemy.Stack(
	"hackerfeed-repo",
	{
		providers: Layer.mergeAll(Cloudflare.providers(), GitHub.providers()),
		state: Cloudflare.state(),
	},
	Effect.gen(function* () {
		const { admins, contributors } = checkPeople(people);
		const preview = yield* environments(admins);
		yield* masterRuleset(yield* Config.Number("ALCHEMY_GITHUB_APP_ID"));
		yield* collaborators({ admins, contributors });
		yield* previewToken(preview);
	}),
);
