import type { palettes } from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { demoUser } from "./app-users";

export type Palette = typeof palettes.$inferSelect;

export const demoPalette: Palette = {
	id: "0b7f3c52-6a1e-4d0b-9c58-2f4a6e8d1c30",
	appUserId: demoUser.id,
	name: "Sunset",
	baseRole: "background",
	baseColor: "#FFF6D5",
	accentColor: "#7C3AED",
	createdAt: sqliteAt("09:00:00"),
	updatedAt: sqliteAt("09:00:00"),
};

export const createFrom = (fields: Partial<Palette> = {}): Palette => ({
	...demoPalette,
	...fields,
});

export const rows: Palette[] = [demoPalette];
