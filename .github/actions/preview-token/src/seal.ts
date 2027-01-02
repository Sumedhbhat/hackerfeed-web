import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const IV_BYTES = 12;
const TAG_BYTES = 16;

function readKey(hex: string) {
	const key = Buffer.from(hex, "hex");
	if (key.length !== 32) throw new Error("The key must be 32 bytes of hex");
	return key;
}

export function checkKey(hex: string) {
	readKey(hex);
}

export function seal(text: string, keyHex: string) {
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv("aes-256-gcm", readKey(keyHex), iv);
	const encrypted = Buffer.concat([
		cipher.update(text, "utf8"),
		cipher.final(),
	]);
	return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function unseal(sealed: string, keyHex: string) {
	const bytes = Buffer.from(sealed, "base64");
	const iv = bytes.subarray(0, IV_BYTES);
	const tag = bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
	const encrypted = bytes.subarray(IV_BYTES + TAG_BYTES);

	const decipher = createDecipheriv("aes-256-gcm", readKey(keyHex), iv);
	decipher.setAuthTag(tag);
	return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
		"utf8",
	);
}
