import { appendFileSync } from "node:fs";
import {
	mintPreviewToken,
	open,
	revokePreviewToken,
	seal,
} from "./src/cloudflare/preview-token.ts";

const env = (name: string) => {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is not set`);
	return value;
};

const cloudflare = () => ({
	accountId: env("CLOUDFLARE_ACCOUNT_ID"),
	apiToken: env("CLOUDFLARE_API_TOKEN"),
});

switch (process.argv[2]) {
	case "mint": {
		const token = await mintPreviewToken(cloudflare(), {
			pr: Number(env("PR_NUMBER")),
			now: new Date(),
		});
		console.log(`::add-mask::${token.value}`);
		appendFileSync(
			env("GITHUB_OUTPUT"),
			`id=${token.id}\nsealed=${seal(token.value, env("PREVIEW_TOKEN_KEY"))}\n`,
		);
		break;
	}
	case "open":
		process.stdout.write(open(env("SEALED_TOKEN"), env("PREVIEW_TOKEN_KEY")));
		break;
	case "revoke":
		await revokePreviewToken(cloudflare(), env("TOKEN_ID"));
		break;
	default:
		throw new Error("Usage: preview-token.ts mint | open | revoke");
}
