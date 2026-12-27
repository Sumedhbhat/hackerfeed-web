import {
	openTestDatabase,
	type TestDatabase,
} from "@hackerfeed/api-database/testing";

type Binding = TestDatabase["$client"];
type Prepared = ReturnType<Binding["prepare"]>;

/** The same D1, adding up the rows its statements read. */
export function countRowsRead({ $client }: TestDatabase) {
	let total = 0;
	const originals = new WeakMap<Prepared, Prepared>();
	const counting = (statement: Prepared): Prepared => {
		const proxy = new Proxy(statement, {
			get(target, key) {
				if (key === "bind")
					return (...values: unknown[]) => counting(target.bind(...values));
				if (key === "all")
					return async () => {
						const result = await target.all();
						total += result.meta.rows_read;
						return result;
					};
				return Reflect.get(target, key);
			},
		});
		originals.set(proxy, statement);
		return proxy;
	};
	const binding: Binding = new Proxy($client, {
		get(target, key) {
			if (key === "prepare")
				return (query: string) => counting(target.prepare(query));
			if (key === "batch")
				return async (statements: Prepared[]) => {
					const results = await target.batch(
						statements.map(
							(statement) => originals.get(statement) ?? statement,
						),
					);
					for (const { meta } of results) total += meta.rows_read;
					return results;
				};
			return Reflect.get(target, key);
		},
	});
	return { counted: openTestDatabase(binding), rowsRead: () => total };
}
