import { setLogUser } from "@hackerfeed/runtime/logger";
import { Context, Data, Effect, Layer } from "effect";
import type { JWTVerifyGetKey } from "jose";
import { createRemoteJWKSet, jwtVerify } from "jose";

const DEFAULT_WORKOS_API_HOSTNAME = "api.workos.com";

export type WorkosConfig = {
	apiHostname?: string;
	clientId: string;
	/** The environment's `iss`; defaults to `<origin>/user_management/<clientId>`. */
	issuer?: string;
};

type SigningKeys = { issuer: string; jwks: JWTVerifyGetKey };

const jwksByUrl = new Map<string, JWTVerifyGetKey>();

export function getBearerToken(authorization?: string): string | null {
	if (!authorization) {
		return null;
	}

	const [scheme, token, ...extraParts] = authorization.trim().split(/\s+/);

	if (scheme !== "Bearer" || !token || extraParts.length > 0) {
		return null;
	}

	return token;
}

/** WorkOS's issuer and signing keys for this client, at the URLs WorkOS documents. */
function getSigningKeys({
	apiHostname,
	clientId,
	issuer,
}: WorkosConfig): SigningKeys {
	const hostname = apiHostname?.trim() || DEFAULT_WORKOS_API_HOSTNAME;
	const origin = new URL(
		/^https?:\/\//i.test(hostname) ? hostname : `https://${hostname}`,
	).origin;
	const jwksUrl = `${origin}/sso/jwks/${encodeURIComponent(clientId)}`;
	let jwks = jwksByUrl.get(jwksUrl);

	if (!jwks) {
		jwks = createRemoteJWKSet(new URL(jwksUrl));
		jwksByUrl.set(jwksUrl, jwks);
	}

	return {
		issuer:
			issuer?.trim() ||
			`${origin}/user_management/${encodeURIComponent(clientId)}`,
		jwks,
	};
}

export class Unauthenticated extends Data.TaggedError("Unauthenticated") {}

class RejectedToken extends Data.TaggedError("RejectedToken")<{
	code: string;
	cause?: unknown;
}> {}

const rejectedWith = (cause: unknown) =>
	new RejectedToken({
		code:
			cause instanceof Error && "code" in cause
				? String(cause.code)
				: "unknown",
		cause,
	});

/**
 * Verifies an AuthKit access token as WorkOS documents: signed by the
 * client's JWKS, carrying an unexpired `exp`, from the client's issuer, and
 * issued to this application (`client_id`, since AuthKit sets no `aud`).
 *
 * `jose` rather than `effect/jose`: it keeps the JWKS between requests, and
 * on Workers a request waiting on another's `effect/jose` fetch hangs once
 * that other request is cancelled.
 */
export class TokenVerifier extends Context.Service<
	TokenVerifier,
	{
		/** The WorkOS user id behind an `Authorization: Bearer` header. */
		verify(authorization?: string): Effect.Effect<string, Unauthenticated>;
	}
>()("@hackerfeed/api-auth/TokenVerifier") {
	static readonly layer = (workos: WorkosConfig) =>
		Layer.succeed(TokenVerifier, {
			verify: Effect.fn("TokenVerifier.verify", { captureStackTrace: false })(
				function* (authorization) {
					const token = getBearerToken(authorization);
					if (!token) return yield* new Unauthenticated();

					const { issuer, jwks } = yield* Effect.try({
						try: () => getSigningKeys(workos),
						catch: (cause) => new RejectedToken({ code: "config", cause }),
					});
					const { payload } = yield* Effect.tryPromise({
						try: () =>
							jwtVerify(token, jwks, { issuer, requiredClaims: ["exp"] }),
						catch: rejectedWith,
					});
					if (payload.client_id !== workos.clientId)
						return yield* new RejectedToken({ code: "client_id" });

					const workosUserId = payload.sub;
					if (typeof workosUserId !== "string" || !workosUserId.trim())
						return yield* new Unauthenticated();

					yield* Effect.sync(() => setLogUser(workosUserId));
					return workosUserId;
				},
				Effect.catchTag("RejectedToken", ({ code, cause }) =>
					// Expired tokens are routine (AuthKit refreshes them); anything else
					// points at a key, issuer, client id or clock problem worth seeing in Sentry.
					(code === "ERR_JWT_EXPIRED"
						? Effect.void
						: Effect.logWarning("Rejected WorkOS access token", {
								code,
								error: cause,
							})
					).pipe(Effect.andThen(new Unauthenticated())),
				),
			),
		});
}
