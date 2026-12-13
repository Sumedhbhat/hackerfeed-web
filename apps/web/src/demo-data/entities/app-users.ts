import type { appUsers } from "@hackerfeed/entity-state/tables";

export type AppUser = typeof appUsers.$inferSelect;

export const demoUser: AppUser = {
	id: "demo-user",
	workosUserId: "demo-workos-user",
};

export const createFrom = (fields: Partial<AppUser> = {}): AppUser => ({
	...demoUser,
	...fields,
});

export const rows: AppUser[] = [demoUser];
