import * as Plan from "alchemy/Plan";
import type { CompiledStack } from "alchemy/Stack";
import { Stage } from "alchemy/Stage";
import * as Effect from "effect/Effect";

type Planned = {
	action: string;
	props: Record<string, unknown>;
	resource: { RemovalPolicy?: string; Props: Record<string, never> };
};

export const NOW = new Date("2026-12-14T10:00:00Z");

// Plans a stack against fake providers and empty state; nothing is applied.
export async function plan(
	stack: Effect.Effect<CompiledStack, unknown, unknown>,
	stage: string,
) {
	const planned = await Effect.runPromise(
		Effect.gen(function* () {
			const compiled = yield* stack;
			return yield* Plan.make(compiled).pipe(
				Effect.provideContext(compiled.services),
			);
		}).pipe(
			Effect.provideService(Stage, stage),
			Effect.scoped,
		) as Effect.Effect<Plan.Plan<unknown>>,
	);
	const resources = planned.resources as Record<string, Planned>;
	return Object.assign(
		(id: string) => {
			const found = resources[id];
			if (!found)
				throw new Error(
					`${id} is not planned; planned: ${Object.keys(resources).join(", ")}`,
				);
			return found;
		},
		{ ids: Object.keys(resources) },
	);
}
