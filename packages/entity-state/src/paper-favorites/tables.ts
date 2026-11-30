import { sql } from "drizzle-orm";
import { index, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { uuidPrimaryKey } from "../columns";
import { hfPapers } from "../papers/tables";
import { appUsers } from "../users/tables";

export const paperFavorites = sqliteTable(
	"paper_favorites",
	{
		id: uuidPrimaryKey(),
		appUserId: text()
			.notNull()
			.references(() => appUsers.id, { onDelete: "cascade" }),
		paperId: text()
			.notNull()
			.references(() => hfPapers.id, { onDelete: "cascade" }),
		createdAt: text().notNull().default(sql`CURRENT_TIMESTAMP`),
	},
	(table) => [
		unique().on(table.appUserId, table.paperId),
		index("paper_favorites_app_user_id_created_at_id_idx").on(
			table.appUserId,
			table.createdAt,
			table.id,
		),
		index("paper_favorites_paper_id_idx").on(table.paperId),
	],
);
