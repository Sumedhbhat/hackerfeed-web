import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { WorkOSApi, WorkOSError } from "../src/workos/api.ts";

type Item = { id: string } & Record<string, unknown>;

export function fakeWorkOS() {
	const tables: Record<string, Item[]> = {
		"/user_management/redirect_uris": [],
		"/user_management/cors_origins": [],
	};
	let next = 0;

	const request = (method: string, path: string, body?: object) =>
		Effect.suspend((): Effect.Effect<unknown, WorkOSError> => {
			const [base, query = ""] = path.split("?");
			const table = tables[base];
			if (table) {
				if (method === "GET") {
					const limit = Number(new URLSearchParams(query).get("limit"));
					const after = new URLSearchParams(query).get("after");
					const start = after
						? table.findIndex((item) => item.id === after) + 1
						: 0;
					const data = table.slice(start, start + Math.min(limit, 2));
					const last = data.at(-1);
					const more = last !== undefined && table.at(-1) !== last;
					return Effect.succeed({
						data,
						list_metadata: { after: more ? last.id : null },
					});
				}
				if (method === "POST") {
					const defaults = base.endsWith("redirect_uris")
						? { default: false }
						: {};
					const item: Item = { id: `id_${++next}`, ...defaults, ...body };
					table.push(item);
					return Effect.succeed(item);
				}
			}
			const slash = path.lastIndexOf("/");
			const owner = tables[path.slice(0, slash)];
			const index =
				owner?.findIndex((item) => item.id === path.slice(slash + 1)) ?? -1;
			if (!owner || index < 0) {
				return Effect.fail(
					new WorkOSError({ status: 404, message: `${method} ${path}` }),
				);
			}
			if (method === "DELETE") {
				owner.splice(index, 1);
				return Effect.succeed(undefined);
			}
			for (const item of owner) item.default = false;
			Object.assign(owner[index], body);
			return Effect.succeed(owner[index]);
		});

	return {
		tables,
		layer: Layer.succeed(WorkOSApi, { request }),
	};
}
