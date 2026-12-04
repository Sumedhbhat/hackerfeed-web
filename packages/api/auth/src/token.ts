import { logger, setLogUser } from "@hackerfeed/runtime/logger";
import type { JWTVerifyGetKey } from "jose";
import { createRemoteJWKSet, jwtVerify } from "jose";

const DEFAULT_WORKOS_API_HOSTNAME = "api.workos.com";

export type WorkosConfig = {
	apiHostname?: string;
	clientId: string;
	/** The environment's `iss`; defaults to `<origin>/user_management/<clientId>`. */
	issuer?: string;
};

type TokenVerifier = { issuer: string; jwks: JWTVerifyGetKey };

const jwksByUrl = new Map<string, JWTVerifyGetKey>();

export function getBearerToken(request: Request): string | null {
	const authorization = request.headers.get("Authorization");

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
function getTokenVerifier({
	apiHostname,
	clientId,
	issuer,
}: WorkosConfig): TokenVerifier {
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

/**
 * Verifies an AuthKit access token as WorkOS documents: signed by the
 * client's JWKS, carrying an unexpired `exp`, from the client's issuer, and
 * issued to this application (`client_id`, since AuthKit sets no `aud`).
 */
async function verifyWorkosAccessToken(
	token: string,
	{ issuer, jwks }: TokenVerifier,
	clientId: string,
): Promise<string | null> {
	try {
		const { payload } = await jwtVerify(token, jwks, {
			issuer,
			requiredClaims: ["exp"],
		});

		if (payload.client_id !== clientId) {
			logger.warn("Rejected WorkOS access token", { code: "client_id" });
			return null;
		}

		if (typeof payload.sub !== "string" || payload.sub.trim() === "") {
			return null;
		}

		return payload.sub;
	} catch (error) {
		// Expired tokens are routine (AuthKit refreshes them); anything else
		// points at a key, issuer, client id or clock problem worth seeing in Sentry.
		const code =
			error instanceof Error && "code" in error
				? String(error.code)
				: "unknown";
		if (code !== "ERR_JWT_EXPIRED") {
			logger.warn("Rejected WorkOS access token", { code, error });
		}
		return null;
	}
}

/** The WorkOS user id behind a request's `Authorization: Bearer` token, or null. */
export function createRequestAuthenticator(workos: WorkosConfig) {
	return async function authenticate(request: Request): Promise<string | null> {
		const token = getBearerToken(request);
		if (!token) return null;
		let verifier: TokenVerifier;
		try {
			verifier = getTokenVerifier(workos);
		} catch (error) {
			logger.warn("Rejected WorkOS access token", { code: "config", error });
			return null;
		}
		const workosUserId = await verifyWorkosAccessToken(
			token,
			verifier,
			workos.clientId,
		);
		if (workosUserId) setLogUser(workosUserId);
		return workosUserId;
	};
}
