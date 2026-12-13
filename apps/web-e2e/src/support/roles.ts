import type { Locator, Page } from "@playwright/test";

type AriaRole = Parameters<Page["getByRole"]>[0];
type Options = Parameters<Page["getByRole"]>[1];

export type RoleLocators = {
	readonly [Role in AriaRole]: (options?: Options) => Locator;
} & {
	within(scope: Locator): RoleLocators;
};

export function roles(scope: Page | Locator): RoleLocators {
	const within = (locator: Locator) => roles(locator);
	return new Proxy({ within } as RoleLocators, {
		get: (target, key) =>
			Object.hasOwn(target, key)
				? Reflect.get(target, key)
				: typeof key === "string" && key !== "then"
					? (options?: Options) => scope.getByRole(key as AriaRole, options)
					: undefined,
	});
}
