import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// No imports from node_modules: the job that mints tokens runs this file
// without installing anything.

const API = "https://api.cloudflare.com/client/v4";

export const PREVIEW_PARENT = "hackerfeed-web-dev";
export const TOKEN_PREFIX = "hackerfeed-preview-pr-";
export const LIFETIME_MS = 5 * 60_000;
export const PERMISSION_GROUPS = {
	"Individual Workers Editor": "7e79ec33834341f28dd431ab73884400",
	"Workers Scripts Read": "1a71c399035b4950a1bd1466bbe4f420",
};

export type Cloudflare = {
	accountId: string;
	apiToken: string;
	fetch?: typeof fetch;
};

type Envelope<T> = {
	success: boolean;
	result: T;
	errors?: { code: number; message: string }[];
};

type Token = { id: string; name: string; expires_on?: string; value?: string };

class CloudflareError extends Error {
	readonly status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

async function call<T>(
	cf: Cloudflare,
	path: string,
	init: { method?: string; body?: unknown } = {},
) {
	const method = init.method ?? "GET";
	const response = await (cf.fetch ?? fetch)(
		`${API}/accounts/${cf.accountId}${path}`,
		{
			method,
			headers: {
				authorization: `Bearer ${cf.apiToken}`,
				"content-type": "application/json",
			},
			body: init.body === undefined ? undefined : JSON.stringify(init.body),
		},
	);
	const envelope = (await response
		.json()
		.catch(() => null)) as Envelope<T> | null;
	if (!response.ok || !envelope?.success) {
		const reason =
			envelope?.errors?.map((e) => `${e.code} ${e.message}`).join("; ") ||
			`HTTP ${response.status}`;
		throw new CloudflareError(
			response.status,
			`${method} ${path.split("?")[0]}: ${reason}`,
		);
	}
	return envelope;
}

const cloudflareTime = (date: Date) =>
	date.toISOString().replace(/\.\d{3}Z$/, "Z");

export const previewPolicies = (accountId: string, workerTag: string) => {
	const account = `com.cloudflare.api.account.${accountId}`;
	return [
		{
			effect: "allow",
			permission_groups: [
				{ id: PERMISSION_GROUPS["Individual Workers Editor"] },
			],
			resources: {
				[account]: { [`com.cloudflare.edge.worker.script.${workerTag}`]: "*" },
			},
		},
		{
			effect: "allow",
			permission_groups: [{ id: PERMISSION_GROUPS["Workers Scripts Read"] }],
			resources: { [account]: "*" },
		},
	];
};

async function workerTag(cf: Cloudflare, name: string) {
	const { result } = await call<{ id: string; tag: string }[]>(
		cf,
		"/workers/scripts",
	);
	const script = result.find((s) => s.id === name);
	if (!script) throw new Error(`Worker ${name} not found`);
	return script.tag;
}

const PAGE_SIZE = 50;
const MAX_PAGES = 100;

async function listTokens(cf: Cloudflare) {
	const tokens = new Map<string, Token>();
	for (let page = 1; page <= MAX_PAGES; page++) {
		const { result } = await call<Token[]>(
			cf,
			`/tokens?include_expired=true&per_page=${PAGE_SIZE}&page=${page}`,
		);
		if (result.length === 0) break;
		for (const token of result) tokens.set(token.id, token);
	}
	return [...tokens.values()];
}

export async function revokePreviewToken(cf: Cloudflare, id: string) {
	try {
		await call(cf, `/tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
	} catch (error) {
		if (!(error instanceof CloudflareError && error.status === 404))
			throw error;
	}
}

// Deletes preview tokens a cancelled or failed run never revoked.
export async function sweepExpiredPreviewTokens(cf: Cloudflare, now: Date) {
	const expired = (await listTokens(cf)).filter(
		(token) =>
			token.name.startsWith(TOKEN_PREFIX) &&
			token.expires_on !== undefined &&
			Date.parse(token.expires_on) <= now.getTime(),
	);
	const failed: string[] = [];
	for (const token of expired) {
		await revokePreviewToken(cf, token.id).catch(() => failed.push(token.id));
	}
	if (failed.length > 0)
		throw new Error(`Could not delete ${failed.join(", ")}`);
	return expired.length;
}

export async function mintPreviewToken(
	cf: Cloudflare,
	props: { pr: number; now: Date },
) {
	await sweepExpiredPreviewTokens(cf, props.now).catch((error: Error) =>
		console.log(`::warning::Expired preview tokens remain: ${error.message}`),
	);
	const tag = await workerTag(cf, PREVIEW_PARENT);
	const { result } = await call<Token>(cf, "/tokens", {
		method: "POST",
		body: {
			name: `${TOKEN_PREFIX}${props.pr}`,
			policies: previewPolicies(cf.accountId, tag),
			expires_on: cloudflareTime(new Date(props.now.getTime() + LIFETIME_MS)),
		},
	});
	if (!result.value) throw new Error("Cloudflare returned no token value");
	return { id: result.id, value: result.value };
}

const aesKey = (hex: string) => {
	const key = Buffer.from(hex, "hex");
	if (key.length !== 32) throw new Error("The key must be 32 bytes of hex");
	return key;
};

// GitHub drops job outputs that contain secrets, so the token crosses from
// the minting job to the upload job encrypted with a key both environments
// hold.
export function seal(value: string, keyHex: string) {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", aesKey(keyHex), iv);
	const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function open(sealed: string, keyHex: string) {
	const bytes = Buffer.from(sealed, "base64");
	const decipher = createDecipheriv(
		"aes-256-gcm",
		aesKey(keyHex),
		bytes.subarray(0, 12),
	);
	decipher.setAuthTag(bytes.subarray(12, 28));
	return Buffer.concat([
		decipher.update(bytes.subarray(28)),
		decipher.final(),
	]).toString("utf8");
}
