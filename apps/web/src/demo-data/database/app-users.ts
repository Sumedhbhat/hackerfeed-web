import type { appUsers } from "@hackerfeed/entity-state/tables";

type AppUser = typeof appUsers.$inferSelect;

/** The fixed demo session owns these fixture rows. */
export const demoUser: AppUser = {
	id: "demo-user",
	workosUserId: "demo-workos-user",
};

export const appUserRows: AppUser[] = [demoUser];
