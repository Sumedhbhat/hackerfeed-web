import { isPushServiceEndpoint } from "@hackerfeed/entity-state/notifications";
import { Clock, Context, Data, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";

export type VapidConfig = {
	publicKey: string;
	privateKey: string;
	subject: string;
};

export type PushResult = "sent" | "gone" | "failed";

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

export class PushFailed extends Data.TaggedError("PushFailed")<{
	cause: unknown;
}> {}

/** Nudges a browser with an empty push. `WebPush.off` when no VAPID keys are configured. */
export class WebPush extends Context.Service<
	WebPush,
	{
		readonly enabled: boolean;
		send(endpoint: string): Effect.Effect<PushResult, PushFailed>;
	}
>()("@hackerfeed/api-features/WebPush") {
	static readonly off = Layer.succeed(WebPush, {
		enabled: false,
		send: () => Effect.succeed("failed"),
	});

	static readonly layer = (config: VapidConfig) =>
		Layer.effect(
			WebPush,
			Effect.gen(function* () {
				const http = yield* HttpClient.HttpClient;
				const signingKey = yield* Effect.cached(
					Effect.tryPromise({
						try: async () => importVapidKey(config),
						catch: (cause) => new PushFailed({ cause }),
					}),
				);
				const tokens = new Map<string, Promise<string>>();

				const tokenFor = Effect.fnUntraced(function* (audience: string) {
					const key = yield* signingKey;
					const now = new Date(yield* Clock.currentTimeMillis);
					let token = tokens.get(audience);
					if (!token) {
						token = signVapidToken(key, audience, config.subject, now);
						tokens.set(audience, token);
					}
					return yield* Effect.tryPromise({
						try: () => token,
						catch: (cause) => new PushFailed({ cause }),
					});
				});

				const send = Effect.fn("WebPush.send")(
					function* (
						endpoint: string,
					): Effect.fn.Return<PushResult, PushFailed> {
						if (!isPushServiceEndpoint(endpoint)) return "gone";
						const pushService = new URL(endpoint).origin;
						const token = yield* tokenFor(pushService);

						const { status } = yield* HttpClientRequest.post(endpoint).pipe(
							HttpClientRequest.setHeaders({
								Authorization: `vapid t=${token}, k=${config.publicKey}`,
								TTL: String(TTL_S),
								Urgency: "normal",
							}),
							HttpClientRequest.bodyUint8Array(new Uint8Array(0)),
							http.execute,
							// Only the cause: the error itself names the endpoint, which is a secret.
							Effect.mapError(
								({ reason }) => new PushFailed({ cause: reason.cause }),
							),
						);
						if (status >= 200 && status < 300) return "sent";
						// Not 403: a bad VAPID deploy would otherwise forget every browser.
						if (status === 404 || status === 410) return "gone";
						yield* Effect.logWarning("Web push service refused a push", {
							status,
							pushService,
						});
						return "failed";
					},
					Effect.provideService(FetchHttpClient.RequestInit, {
						redirect: "manual",
					}),
					// A traced request would record the endpoint.
					Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
				);

				return { enabled: true, send };
			}),
		);
}
