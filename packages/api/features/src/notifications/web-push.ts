import { isPushServiceEndpoint } from "@hackerfeed/entity-state/notifications";
import { logger } from "@hackerfeed/runtime/logger";

export type VapidConfig = {
	publicKey: string;
	privateKey: string;
	subject: string;
};

export type PushResult = "sent" | "gone" | "failed";
export type PushSender = (endpoint: string) => Promise<PushResult>;

const TOKEN_LIFETIME_S = 12 * 60 * 60;
const TTL_S = 24 * 60 * 60;

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
	const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
	const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function bytesToBase64Url(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

const encodeJson = (value: unknown) =>
	bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)));

function importVapidKey({ publicKey, privateKey }: VapidConfig) {
	const point = base64UrlToBytes(publicKey);
	if (point.length !== 65 || point[0] !== 4)
		throw new Error("VAPID public key must be an uncompressed P-256 point");
	return crypto.subtle.importKey(
		"jwk",
		{
			kty: "EC",
			crv: "P-256",
			x: bytesToBase64Url(point.slice(1, 33)),
			y: bytesToBase64Url(point.slice(33, 65)),
			d: privateKey,
		},
		{ name: "ECDSA", namedCurve: "P-256" },
		false,
		["sign"],
	);
}

export async function signVapidToken(
	key: CryptoKey,
	audience: string,
	subject: string,
	now: Date,
): Promise<string> {
	const unsigned = `${encodeJson({ typ: "JWT", alg: "ES256" })}.${encodeJson({
		aud: audience,
		exp: Math.floor(now.getTime() / 1000) + TOKEN_LIFETIME_S,
		sub: subject,
	})}`;
	const signature = await crypto.subtle.sign(
		{ name: "ECDSA", hash: "SHA-256" },
		key,
		new TextEncoder().encode(unsigned),
	);
	return `${unsigned}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

export function createWebPushSender(
	config: VapidConfig,
	{ now = () => new Date() }: { now?: () => Date } = {},
): PushSender {
	const key = importVapidKey(config);
	const tokens = new Map<string, Promise<string>>();

	return async (endpoint) => {
		if (!isPushServiceEndpoint(endpoint)) return "gone";
		const audience = new URL(endpoint).origin;
		let token = tokens.get(audience);
		if (!token) {
			token = key.then((signingKey) =>
				signVapidToken(signingKey, audience, config.subject, now()),
			);
			tokens.set(audience, token);
		}

		const response = await fetch(endpoint, {
			method: "POST",
			headers: {
				Authorization: `vapid t=${await token}, k=${config.publicKey}`,
				TTL: String(TTL_S),
				Urgency: "normal",
			},
			body: new Uint8Array(0),
			redirect: "manual",
		});
		if (response.ok) return "sent";
		// Not 403: a bad VAPID deploy would otherwise forget every browser.
		if (response.status === 404 || response.status === 410) return "gone";
		logger.warn("Web push service refused a push", {
			status: response.status,
			pushService: audience,
		});
		return "failed";
	};
}
