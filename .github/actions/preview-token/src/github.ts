import { appendFileSync } from "node:fs";

export function input(name: string) {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is not set`);
	return value;
}

export function hideInLogs(secret: string) {
	console.log(`::add-mask::${secret}`);
}

export function checkOutputs() {
	appendFileSync(input("GITHUB_OUTPUT"), "");
}

export function setOutput(name: string, value: string) {
	appendFileSync(input("GITHUB_OUTPUT"), `${name}=${value}\n`);
}

export function warn(message: string) {
	console.log(`::warning::${message}`);
}
