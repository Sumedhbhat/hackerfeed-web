import type { favorites } from "@hackerfeed/entity-state/tables";
import { sqliteAt } from "../defaults";
import { demoUser } from "./app-users";
import * as stories from "./stories";

export type Favorite = typeof favorites.$inferSelect;

export const createFrom = (
	story: stories.Story,
	fields: Partial<Favorite> = {},
): Favorite => ({
	id: `${story.id}-favorite`,
	appUserId: demoUser.id,
	storyId: story.id,
	createdAt: sqliteAt("10:30:00"),
	...fields,
});

export const rows: Favorite[] = stories.rows
	.slice(0, 3)
	.map((story, index) =>
		createFrom(story, { createdAt: sqliteAt(`1${index}:30:00`) }),
	);
