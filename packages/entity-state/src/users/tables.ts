import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { uuidPrimaryKey } from "../columns";

export const appUsers = sqliteTable("app_users", {
	id: uuidPrimaryKey(),
	workosUserId: text().notNull().unique(),
});
