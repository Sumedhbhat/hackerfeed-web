import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { uuidPrimaryKey } from "../columns";

export const stories = sqliteTable("stories", {
	id: uuidPrimaryKey(),
	hnStoryId: integer().notNull().unique(),
	title: text(),
	url: text(),
	text: text(),
	score: integer().notNull().default(0),
	hnPostedAt: text(),
	authorUsername: text(),
	commentCount: integer().notNull().default(0),
	commentIds: text().notNull().default("[]"),
});
