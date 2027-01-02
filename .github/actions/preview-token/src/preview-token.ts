import { type Account, CloudflareError, cloudflare } from "./cloudflare.ts";

export const PREVIEW_WORKER = "hackerfeed-web-dev";
export const TOKEN_PREFIX = "hackerfeed-preview-pr-";
export const LIFETIME_MS = 5 * 60_000;
export const PERMISSION_GROUPS = {
	"Individual Workers Editor": "7e79ec33834341f28dd431ab73884400",
	"Workers Scripts Read": "1a71c399035b4950a1bd1466bbe4f420",
};

type Token = {
	id: string;
	name: string;
	expires_on?: string;
	value?: string;
};

// Cloudflare token policies name a Worker by its tag, never by its name.
async function workerTag(account: Account, name: string) {
	const scripts = await cloudflare<{ id: string; tag: string }[]>(
		account,
		"GET",
		"/workers/scripts",
	);
	const script = scripts.find((s) => s.id === name);
	if (!script) throw new Error(`Worker ${name} not found`);
	return script.tag;
}

export function previewPolicies(accountId: string, workerTag: string) {
	const account = `com.cloudflare.api.account.${accountId}`;
	const worker = `com.cloudflare.edge.worker.script.${workerTag}`;
	return [
		{
			effect: "allow",
			permission_groups: [
				{ id: PERMISSION_GROUPS["Individual Workers Editor"] },
			],
			resources: { [account]: { [worker]: "*" } },
		},
		{
			effect: "allow",
			permission_groups: [{ id: PERMISSION_GROUPS["Workers Scripts Read"] }],
			resources: { [account]: "*" },
		},
	];
}

function cloudflareTime(date: Date) {
	return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export async function mintPreviewToken(
	account: Account,
	pullRequest: number,
	now: Date,
) {
	const tag = await workerTag(account, PREVIEW_WORKER);
	const token = await cloudflare<Token>(account, "POST", "/tokens", {
		name: `${TOKEN_PREFIX}${pullRequest}`,
		policies: previewPolicies(account.id, tag),
		expires_on: cloudflareTime(new Date(now.getTime() + LIFETIME_MS)),
	});

	if (!token.id) throw new Error("Cloudflare returned no token id");
	if (!token.value) {
		await revokePreviewToken(account, token.id);
		throw new Error("Cloudflare returned no token value");
	}
	return { id: token.id, value: token.value };
}

export async function revokePreviewToken(account: Account, id: string) {
	try {
		await cloudflare(account, "DELETE", `/tokens/${encodeURIComponent(id)}`);
	} catch (error) {
		const alreadyGone =
			error instanceof CloudflareError && error.status === 404;
		if (!alreadyGone) throw error;
	}
}

const PAGE_SIZE = 50;
const MAX_PAGES = 100;

async function listTokens(account: Account) {
	const tokens: Token[] = [];
	for (let page = 1; page <= MAX_PAGES; page++) {
		const query = `include_expired=true&per_page=${PAGE_SIZE}&page=${page}`;
		const batch = await cloudflare<Token[]>(account, "GET", `/tokens?${query}`);
		if (batch.length === 0) break;
		tokens.push(...batch);
	}
	return tokens;
}

// Expired tokens stay listed until deleted, so this clears the ones a
// cancelled run never revoked.
export async function deleteExpiredPreviewTokens(account: Account, now: Date) {
	const expired = (await listTokens(account)).filter(
		(token) =>
			token.name.startsWith(TOKEN_PREFIX) &&
			token.expires_on !== undefined &&
			Date.parse(token.expires_on) <= now.getTime(),
	);

	const failed: string[] = [];
	for (const token of expired) {
		await revokePreviewToken(account, token.id).catch(() =>
			failed.push(token.id),
		);
	}
	if (failed.length > 0) {
		throw new Error(`Could not delete ${failed.join(", ")}`);
	}
}
