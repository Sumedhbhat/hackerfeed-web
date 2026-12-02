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

/** WorkOS AuthKit: publishes the JWKS that signs readers' access tokens. */
export function createFakeWorkos(key: SigningKey) {
	const clientId = "client_test";

	return {
		clientId,
		apiHostname: "api.workos.com",
		/** An access token AuthKit would issue to this WorkOS user. */
		accessToken(
			workosUserId: string,
			{
				expiresAt = "1h",
				signedWith = key,
			}: { expiresAt?: string | number; signedWith?: SigningKey } = {},
		) {
			return new SignJWT({})
				.setProtectedHeader({ alg: "RS256", kid: signedWith.jwk.kid })
				.setSubject(workosUserId)
				.setIssuedAt()
				.setExpirationTime(expiresAt)
				.sign(signedWith.privateKey);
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
