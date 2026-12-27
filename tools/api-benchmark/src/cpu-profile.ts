import type { SourceMap, SourceMapping } from "node:module";

type Frame = { url: string; lineNumber: number; columnNumber: number };
export type CpuProfile = {
	nodes: {
		id: number;
		callFrame: Frame & { functionName: string };
		children?: number[];
	}[];
	samples: number[];
	timeDeltas: number[];
};

/** CPU milliseconds by the module they were spent in. */
export type CpuTime = Map<string, number>;

/** `effect/rpc`, `jose`, `packages/api/auth`: what a source file is part of. */
function partOf(source: string) {
	const [, installed] = source.split(/.*\/node_modules\//);
	if (!installed)
		return source.replace(/^(\.\.\/)+/, "").replace(/\/src\/.*/, "");
	const [name, ...path] = installed.split("/");
	if (name.startsWith("@")) return `${name}/${path[0]}`;
	return name === "effect" && path.length > 2 ? `${name}/${path[1]}` : name;
}

/** Attributes built-in functions, like `JSON.parse`, to the module that called them. */
export function readCpuTime(
	{ nodes, samples, timeDeltas }: CpuProfile,
	bundleUrl: string,
	sourceMap: SourceMap,
): CpuTime {
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const parents = new Map(
		nodes.flatMap(({ id, children = [] }) =>
			children.map((child) => [child, id] as const),
		),
	);
	const parts = new Map<number, string>();
	const partOfNode = (id: number): string => {
		const known = parts.get(id);
		if (known) return known;
		const frame = byId.get(id)?.callFrame;
		const entry =
			frame?.url === bundleUrl
				? (sourceMap.findEntry(
						frame.lineNumber,
						frame.columnNumber,
					) as Partial<SourceMapping>)
				: undefined;
		const parent = parents.get(id);
		const part = entry?.originalSource
			? partOf(entry.originalSource)
			: parent === undefined || parents.get(parent) === undefined
				? frame?.functionName.startsWith("(")
					? frame.functionName
					: "node"
				: partOfNode(parent);
		parts.set(id, part);
		return part;
	};

	const time: CpuTime = new Map();
	for (const [index, id] of samples.entries()) {
		const part = partOfNode(id);
		if (part === "(idle)") continue;
		time.set(part, (time.get(part) ?? 0) + timeDeltas[index] / 1000);
	}
	return time;
}
