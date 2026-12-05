import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { findImports } from "nx/src/native";
import { readJsonFile } from "nx/src/utils/fileutils";
import { expect, it } from "vitest";

const root = join(import.meta.dirname, "../../..");

type Project = {
	name: string;
	tags?: string[];
	implicitDependencies?: string[];
};

function followsScope(source: Project, target: Project) {
	const sourceScope = source.tags?.find((tag) => tag.startsWith("scope:"));
	const targetScope = target.tags?.find((tag) => tag.startsWith("scope:"));

	if (sourceScope && sourceScope === targetScope) return true;
	if (sourceScope === "scope:api" || sourceScope === "scope:web") {
		if (targetScope === "scope:shared") return true;
	}
	return (
		sourceScope === "scope:web" &&
		targetScope === "scope:api" &&
		target.tags?.includes("type:pipeline")
	);
}

it("tracks internal imports in Nx and enforces project scopes", () => {
	const files = execFileSync(
		"git",
		["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
		{ cwd: root, encoding: "utf8" },
	)
		.split("\0")
		.filter((file) => file && existsSync(join(root, file)));

	const projects = files
		.filter((file) => file.endsWith("/project.json"))
		.map((file) => ({
			...readJsonFile<Project>(join(root, file)),
			dir: posix.dirname(file),
		}))
		.sort((a, b) => b.dir.length - a.dir.length);
	const owner = (file: string) =>
		projects.find(({ dir }) => file.startsWith(`${dir}/`));

	const { compilerOptions } = readJsonFile<{
		compilerOptions: { paths: Record<string, string[]> };
	}>(join(root, "tsconfig.base.json"));

	const sources: Record<string, string[]> = {};
	for (const file of files) {
		if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
		const project = owner(file);
		if (!project) continue;
		sources[project.name] ??= [];
		sources[project.name].push(join(root, file));
	}

	const violations: string[] = [];
	for (const imports of findImports(sources)) {
		const file = relative(root, imports.file).replaceAll("\\", "/");
		const project = owner(file);
		if (!project) continue;

		for (const specifier of [
			...imports.staticImportExpressions,
			...imports.dynamicImportExpressions,
		]) {
			const name = specifier.split("?")[0];
			const targets = name.startsWith(".")
				? [posix.join(posix.dirname(file), name)]
				: name.startsWith("#/")
					? compilerOptions.paths["#/*"].map((path) =>
							path.replace("*", name.slice(2)),
						)
					: (compilerOptions.paths[name] ?? []);
			for (const path of targets) {
				const dependency = owner(posix.normalize(path));
				if (!dependency || project.name === dependency.name) continue;
				if (
					!followsScope(project, dependency) ||
					(name.startsWith("#/") && project.name !== "web")
				) {
					violations.push(
						`${file}: ${project.name} cannot import ${specifier} from ${dependency.name}`,
					);
				} else if (!project.implicitDependencies?.includes(dependency.name)) {
					violations.push(
						`${file}: add ${dependency.name} to ${project.name}'s implicitDependencies (imports ${specifier})`,
					);
				}
			}
		}
	}

	expect(violations).toEqual([]);
});
