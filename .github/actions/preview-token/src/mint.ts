import { checkOutputs, hideInLogs, input, setOutput, warn } from "./github.ts";
import { mintPreviewToken, revokePreviewToken } from "./preview-token.ts";
import { checkKey, seal } from "./seal.ts";

const account = {
	id: input("CLOUDFLARE_ACCOUNT_ID"),
	apiToken: input("CLOUDFLARE_API_TOKEN"),
};
const key = input("PREVIEW_TOKEN_KEY");
const pullRequest = Number(input("PULL_REQUEST"));

checkKey(key);
checkOutputs();

const token = await mintPreviewToken(account, pullRequest, new Date());
hideInLogs(token.value);

try {
	setOutput("id", token.id);
	setOutput("sealed", seal(token.value, key));
} catch (error) {
	await revokePreviewToken(account, token.id).catch((revokeError: Error) =>
		warn(
			`Token ${token.id} stays live until it expires: ${revokeError.message}`,
		),
	);
	throw error;
}
