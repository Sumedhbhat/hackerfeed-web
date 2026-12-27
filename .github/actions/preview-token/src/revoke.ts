import { input, warn } from "./github.ts";
import {
	deleteExpiredPreviewTokens,
	revokePreviewToken,
} from "./preview-token.ts";

const account = {
	id: input("CLOUDFLARE_ACCOUNT_ID"),
	apiToken: input("CLOUDFLARE_API_TOKEN"),
};

await revokePreviewToken(account, input("TOKEN_ID"));

await deleteExpiredPreviewTokens(account, new Date()).catch((error: Error) =>
	warn(`Expired preview tokens remain: ${error.message}`),
);
