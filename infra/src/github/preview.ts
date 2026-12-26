import * as GitHub from "@alchemy.run/github";
import { Random } from "alchemy/Random";
import * as Effect from "effect/Effect";
import { repository } from "./repository.ts";

// Upload preview mints a five-minute token per upload in the preview-token
// environment and hands it to the upload job, in preview, sealed with this
// key. Neither environment holds a stored Cloudflare upload token.
export const previewTokenKey = (environments: {
	preview: GitHub.Environment;
	previewToken: GitHub.Environment;
}) =>
	Effect.gen(function* () {
		const key = yield* Random("PreviewTokenKey");
		for (const [id, environment] of Object.entries(environments)) {
			yield* GitHub.Secret(`PreviewTokenKey-${id}`, {
				...repository,
				environment,
				name: "PREVIEW_TOKEN_KEY",
				value: key.text,
			});
		}
	});
