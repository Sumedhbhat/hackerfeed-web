import { appendFileSync } from "node:fs";
import {
	mintPreviewToken,
	open,
	revokePreviewToken,
	seal,
	sweepExpiredPreviewTokens,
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
		const key = env("PREVIEW_TOKEN_KEY");
		const output = env("GITHUB_OUTPUT");
		seal("", key);
		const cf = cloudflare();
		const token = await mintPreviewToken(cf, {
			pr: Number(env("PR_NUMBER")),
			now: new Date(),
		});
		console.log(`::add-mask::${token.value}`);
		try {
			appendFileSync(
				output,
				`id=${token.id}\nsealed=${seal(token.value, key)}\n`,
			);
		} catch (error) {
			await revokePreviewToken(cf, token.id);
			throw error;
		}
		break;
	}
	case "open":
		process.stdout.write(open(env("SEALED_TOKEN"), env("PREVIEW_TOKEN_KEY")));
		break;
	case "revoke": {
		const cf = cloudflare();
		await revokePreviewToken(cf, env("TOKEN_ID"));
		await sweepExpiredPreviewTokens(cf, new Date()).catch((error: Error) =>
			console.log(`::warning::Expired preview tokens remain: ${error.message}`),
		);
		break;
	}
	default:
		throw new Error("Usage: preview-token.ts mint | open | revoke");
}
