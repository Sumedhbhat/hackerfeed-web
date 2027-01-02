import { execFileSync, fork } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Measure, Measured } from "./api-process.ts";
import { CALLS } from "./calls.ts";

const ROUNDS = 25;
const CALLS_PER_ROUND = 100;
const WARM_UP_CALLS = 1000;
/** What both stages set in infra/src/cloudflare/workers.ts. */
const SENTRY_SAMPLE_RATE = "0.1";

const root = resolve(import.meta.dirname, "../../..");
const base = process.argv[2] ?? "origin/master";
const baseCheckout = mkdtempSync(join(tmpdir(), "api-benchmark-"));

const run = (command: string, args: string[], cwd: string) =>
	execFileSync(command, args, { cwd, stdio: ["ignore", "ignore", "inherit"] });
/** The fast quartile: other work on this machine only ever adds time. */
const typical = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 4)];
const mean = (values: number[]) =>
	values.reduce((total, value) => total + value, 0) / values.length;
const ms = (value: number) => Number(value.toFixed(2));

/** A version of the API in its own process, so neither slows the other's garbage collector. */
async function start(checkout: string) {
	const api = fork(join(import.meta.dirname, "api-process.ts"), [
		checkout,
		SENTRY_SAMPLE_RATE,
	]);
	api.once("exit", () => {
		throw new Error(`The API from ${checkout} stopped`);
	});
	await once(api, "message");
	return async (measure: Measure): Promise<Measured> => {
		api.send(measure);
		const [measured] = await once(api, "message");
		return measured;
	};
}

for (const signal of ["SIGINT", "SIGTERM"])
	process.once(signal, () => process.exit(1));
process.once("exit", () =>
	run("git", ["worktree", "remove", "--force", baseCheckout], root),
);
run(
	"git",
	["worktree", "add", "--quiet", "--detach", baseCheckout, base],
	root,
);
run("bun", ["install", "--frozen-lockfile", "--silent"], baseCheckout);
const checkouts = [baseCheckout, root];
for (const checkout of checkouts)
	run(
		join(checkout, "node_modules/.bin/wrangler"),
		["deploy", "--dry-run", "--outdir", "dist"],
		join(checkout, "apps/api"),
	);

const versions = await Promise.all(checkouts.map(start));
const [firstTag, firstInput] = Object.entries(CALLS)[0];
const [firstBefore, firstNow] = [
	await versions[0]({ tag: firstTag, input: firstInput, count: 1 }),
	await versions[1]({ tag: firstTag, input: firstInput, count: 1 }),
];

const rows: Record<string, { before: number; now: number }> = {};
const parts = versions.map(() => new Map<string, number>());
for (const [tag, input] of Object.entries(CALLS)) {
	const cpu: number[][] = versions.map(() => []);
	for (const measure of versions)
		await measure({ tag, input, count: WARM_UP_CALLS });
	// Rounds alternate, so a busy moment on this machine hits both versions.
	for (let round = 0; round < ROUNDS; round++)
		for (const [version, measure] of versions.entries())
			cpu[version].push(
				(await measure({ tag, input, count: CALLS_PER_ROUND })).cpu,
			);
	for (const [version, measure] of versions.entries()) {
		const { byPart } = await measure({
			tag,
			input,
			count: WARM_UP_CALLS,
			profiled: true,
		});
		for (const [part, spent] of byPart)
			parts[version].set(part, (parts[version].get(part) ?? 0) + spent);
	}
	rows[tag] = { before: typical(cpu[0]), now: typical(cpu[1]) };
}

const table = (row: { before: number; now: number }) => ({
	before: ms(row.before),
	now: ms(row.now),
	ratio: ms(row.now / row.before),
});
const calls = Object.values(rows);
console.log(`CPU milliseconds per request: ${base}, then this checkout`);
console.table({
	...Object.fromEntries(
		Object.entries(rows).map(([tag, row]) => [tag, table(row)]),
	),
	average: table({
		before: mean(calls.map(({ before }) => before)),
		now: mean(calls.map(({ now }) => now)),
	}),
	"first request": table({ before: firstBefore.cpu, now: firstNow.cpu }),
});

console.log("Where it goes, averaged over the same calls");
const [before, now] = parts;
console.table(
	Object.fromEntries(
		[...new Set([...before.keys(), ...now.keys()])]
			.map((part) => ({
				part,
				before: ms((before.get(part) ?? 0) / calls.length),
				now: ms((now.get(part) ?? 0) / calls.length),
			}))
			.filter((row) => Math.max(row.before, row.now) >= 0.02)
			.sort((a, b) => b.now - a.now || b.before - a.before)
			.map(({ part, ...row }) => [part, row]),
	),
);
process.exit();
