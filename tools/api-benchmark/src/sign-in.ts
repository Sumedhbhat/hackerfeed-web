import { createSign, generateKeyPairSync } from "node:crypto";

const CLIENT_ID = "client_benchmark";

const encode = (value: unknown) =>
	Buffer.from(JSON.stringify(value)).toString("base64url");

/** WorkOS's signing keys, and the access token of the reader in seed.sql. */
export function createSignIn() {
	const { privateKey, publicKey } = generateKeyPairSync("rsa", {
		modulusLength: 2048,
	});
	const token = [
		encode({ alg: "RS256", kid: "key" }),
		encode({
			iss: `https://api.workos.com/user_management/${CLIENT_ID}`,
			sub: "user_reader",
			client_id: CLIENT_ID,
			exp: Math.floor(Date.now() / 1000) + 3600,
		}),
	].join(".");
	const signature = createSign("RSA-SHA256").update(token);
	return {
		clientId: CLIENT_ID,
		accessToken: `${token}.${signature.sign(privateKey, "base64url")}`,
		keys: [
			{ ...publicKey.export({ format: "jwk" }), kid: "key", alg: "RS256" },
		],
	};
}
