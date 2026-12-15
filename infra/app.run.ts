import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { database } from "./src/cloudflare/database.ts";
import { apiWorker, webWorker } from "./src/cloudflare/workers.ts";
import { currentStage } from "./src/stages.ts";
import * as WorkOS from "./src/workos/sign-in.ts";

export default Alchemy.Stack(
	"hackerfeed",
	{
		providers: Layer.mergeAll(Cloudflare.providers(), WorkOS.providers()),
		state: Cloudflare.state(),
	},
	Effect.gen(function* () {
		const stage = yield* currentStage;
		const db = yield* database(stage);
		const api = yield* apiWorker(stage, db);
		const web = yield* webWorker(stage, api);
		yield* WorkOS.signIn(stage.signIn);
		return { apiUrl: api.url, webUrl: web.url };
	}),
);
