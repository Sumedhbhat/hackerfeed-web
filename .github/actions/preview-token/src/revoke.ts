import { input, warn } from "./github.ts";
import {
	deleteExpiredPreviewTokens,
	revokePreviewToken,
} from "./preview-token.ts";

const account = {
	id: input("CLOUDFLARE_ACCOUNT_ID"),
	apiToken: input("CLOUDFLARE_API_TOKEN"),
};

let revokeFailure: unknown;
await revokePreviewToken(account, input("TOKEN_ID")).catch((error) => {
	revokeFailure = error;
});

await deleteExpiredPreviewTokens(account, new Date()).catch((error: Error) =>
	warn(`Expired preview tokens remain: ${error.message}`),
);

if (revokeFailure) throw revokeFailure;
