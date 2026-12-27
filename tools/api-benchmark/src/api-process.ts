/** Runs one version of the API's production bundle and measures its CPU time. Started by index.ts. */
import { readFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { registerHooks, SourceMap } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { encodeCall } from "./calls.ts";
import { type CpuProfile, readCpuTime } from "./cpu-profile.ts";
import { openD1 } from "./d1.ts";
import { createSignIn } from "./sign-in.ts";

export type Measure = {
	tag: string;
	input?: unknown;
	count: number;
	profiled?: boolean;
};
/** CPU milliseconds per call; `byPart` only when profiled. */
export type Measured = { cpu: number; byPart: [part: string, cpu: number][] };

const ORIGIN = "https://hackerfeed.example";

// The bundle replaces `globalThis.process` with the Workers one.
const { process } = globalThis;
const [, , checkout, sentrySampleRate] = process.argv;
const dist = join(checkout, "apps/api/dist");
const bundle = readFileSync(join(dist, "index.js"), "utf8");
const wire = bundle.includes("@orpc/server") ? "orpc" : "effect";
const sourceMap = new SourceMap(
	JSON.parse(readFileSync(join(dist, "index.js.map"), "utf8")),
);
const { accessToken, clientId, keys } = createSignIn();

// WorkOS's keys and Sentry's intake: nothing leaves this machine.
globalThis.fetch = async () => Response.json({ keys });

const WORKERS_MODULE =
	"data:text/javascript,export class DurableObject{};export class WorkerEntrypoint{};export class WorkflowEntrypoint{};export class RpcTarget{};export const env={};export const exports={};export const waitUntil=()=>{};export default {}";
registerHooks({
	resolve: (specifier, context, next) =>
		specifier.startsWith("cloudflare:")
			? { url: WORKERS_MODULE, format: "module", shortCircuit: true }
			: next(specifier, context),
});

const env = {
	DB: openD1(checkout),
	ALLOWED_ORIGIN: ORIGIN,
	WORKOS_CLIENT_ID: clientId,
	SENTRY_DSN: "https://key@o1.ingest.sentry.io/1",
	SENTRY_TRACES_SAMPLE_RATE: sentrySampleRate,
};
const bundleUrl = pathToFileURL(join(dist, "index.js")).href;
const { default: worker } = await import(bundleUrl);

async function call(tag: string, input: unknown) {
	const { path, body } = encodeCall(tag, input, wire);
	const request = new Request(`https://api.example${path}`, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${accessToken}`,
			"Content-Type": "application/json",
			Origin: ORIGIN,
		},
		body: JSON.stringify(body),
	});
	const response: Response = await worker.fetch(request, env, {
		waitUntil() {},
		passThroughOnException() {},
	});
	const answer = await response.text();
	if (!response.ok || answer.includes('"_tag":"Failure"'))
		throw new Error(`${tag} failed: ${response.status} ${answer}`);
}

const session = new Session();
session.connect();
await session.post("Profiler.enable");
await session.post("Profiler.setSamplingInterval", { interval: 100 });

process.on("message", async ({ tag, input, count, profiled }: Measure) => {
	if (profiled) await session.post("Profiler.start");
	const start = process.cpuUsage();
	for (let i = 0; i < count; i++) await call(tag, input);
	const { user, system } = process.cpuUsage(start);
	const byPart = profiled
		? readCpuTime(
				(await session.post("Profiler.stop")).profile as CpuProfile,
				bundleUrl,
				sourceMap,
			)
		: [];
	process.send?.({
		cpu: (user + system) / 1000 / count,
		byPart: [...byPart].map(([part, cpu]) => [part, cpu / count]),
	} satisfies Measured);
});
process.send?.("ready");
