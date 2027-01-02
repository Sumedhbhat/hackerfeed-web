import { exportJWK, generateKeyPair, type JWK, SignJWT } from "jose";

/** WorkOS AuthKit as the integration tests see it: no request leaves the machine. */

type SigningKey = { privateKey: CryptoKey; jwk: JWK };

export async function createSigningKey(kid = "test-key"): Promise<SigningKey> {
	const { privateKey, publicKey } = await generateKeyPair("RS256");
	return {
		privateKey,
		jwk: { ...(await exportJWK(publicKey)), kid, alg: "RS256" },
	};
}

/** WorkOS AuthKit: the issuer and JWKS behind readers' access tokens. */
export function createFakeWorkos(key: SigningKey) {
	const clientId = "client_test";
	const issuer = `https://api.workos.com/user_management/${clientId}`;

	return {
		clientId,
		apiHostname: "api.workos.com",
		/** An access token AuthKit would issue to this WorkOS user. */
		accessToken(
			workosUserId: string,
			{
				expiresAt = "1h",
				signedWith = key,
				issuedBy = issuer,
				issuedTo = clientId,
				subject = workosUserId,
			}: {
				expiresAt?: string | number | null;
				signedWith?: SigningKey;
				issuedBy?: string;
				issuedTo?: string;
				subject?: unknown;
			} = {},
		) {
			const jwt = new SignJWT({ client_id: issuedTo, sub: subject as string })
				.setProtectedHeader({ alg: "RS256", kid: signedWith.jwk.kid })
				.setIssuer(issuedBy)
				.setIssuedAt();
			if (expiresAt !== null) jwt.setExpirationTime(expiresAt);
			return jwt.sign(signedWith.privateKey);
		},
		handle(request: Request): Response | undefined {
			const url = new URL(request.url);
			if (url.hostname !== "api.workos.com") return undefined;
			if (url.pathname !== `/sso/jwks/${clientId}`) {
				return Response.json({ message: "Not found" }, { status: 404 });
			}
			return Response.json({ keys: [key.jwk] });
		},
	};
}
