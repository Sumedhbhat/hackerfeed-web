import type { appUsers } from "@hackerfeed/entity-state/tables";

export type AppUser = typeof appUsers.$inferSelect;

/** The fixed demo session owns the other entities' rows. */
export const demoUser: AppUser = {
	id: "demo-user",
	workosUserId: "demo-workos-user",
};

export const createFrom = (fields: Partial<AppUser> = {}): AppUser => ({
	...demoUser,
	...fields,
});

export const rows: AppUser[] = [demoUser];
