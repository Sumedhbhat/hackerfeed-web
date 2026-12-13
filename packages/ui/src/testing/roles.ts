import {
	type ByRoleMatcher,
	type ByRoleOptions,
	screen,
	type waitForOptions,
	within,
} from "@testing-library/dom";

export type AriaRole = ByRoleMatcher extends infer Role
	? Role extends string
		? string extends Role
			? never
			: Role
		: never
	: never;

type Get = <T extends HTMLElement = HTMLElement>(options?: ByRoleOptions) => T;
type Query = <T extends HTMLElement = HTMLElement>(
	options?: ByRoleOptions,
) => T | null;
type Find = <T extends HTMLElement = HTMLElement>(
	options?: ByRoleOptions,
	waitFor?: waitForOptions,
) => Promise<T>;

type ByRole<Q> = { readonly [Role in AriaRole]: Q };

export type RoleQueries = ByRole<Get> & {
	readonly query: ByRole<Query>;
	readonly find: ByRole<Find>;
	within(element: HTMLElement): RoleQueries;
};

type Scope = Pick<typeof screen, "getByRole" | "queryByRole" | "findByRole">;

function byRole<Q, Extra extends object>(
	extra: Extra,
	method: (role: AriaRole) => Q,
): ByRole<Q> & Extra {
	return new Proxy(extra, {
		get: (target, key) =>
			Object.hasOwn(target, key)
				? Reflect.get(target, key)
				: typeof key === "string" && key !== "then"
					? method(key as AriaRole)
					: undefined,
	}) as ByRole<Q> & Extra;
}

function rolesIn(scope: Scope): RoleQueries {
	return byRole(
		{
			query: byRole(
				{},
				(role): Query =>
					(options) =>
						scope.queryByRole(role, options),
			),
			find: byRole(
				{},
				(role): Find =>
					(options, waitFor) =>
						scope.findByRole(role, options, waitFor),
			),
			within: (element: HTMLElement) => rolesIn(within(element)),
		},
		(role): Get =>
			(options) =>
				scope.getByRole(role, options),
	);
}

export const ui = rolesIn(screen);
