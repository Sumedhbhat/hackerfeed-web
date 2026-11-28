import { text } from "drizzle-orm/sqlite-core";

export const uuidPrimaryKey = () =>
	text()
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());
