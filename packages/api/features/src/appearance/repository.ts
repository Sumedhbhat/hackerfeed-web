import type { DatabaseContext } from "@hackerfeed/api-database/client";
import type { PaletteInput } from "@hackerfeed/entity-state/appearance";
import { palettes } from "@hackerfeed/entity-state/tables";
import { and, asc, count, eq, sql } from "drizzle-orm";

export type PaletteRow = typeof palettes.$inferSelect;

export function createAppearanceRepository(database: DatabaseContext) {
	const ownPalette = (appUserId: string, id: string) =>
		and(eq(palettes.appUserId, appUserId), eq(palettes.id, id));

	return {
		listPalettes(appUserId: string) {
			return database
				.select()
				.from(palettes)
				.where(eq(palettes.appUserId, appUserId))
				.orderBy(asc(palettes.createdAt), asc(palettes.id))
				.all();
		},

		async getPalette(
			appUserId: string,
			id: string,
		): Promise<PaletteRow | null> {
			const [row] = await database
				.select()
				.from(palettes)
				.where(ownPalette(appUserId, id))
				.limit(1)
				.all();

			return row ?? null;
		},

		async countPalettes(appUserId: string) {
			const [row] = await database
				.select({ total: count() })
				.from(palettes)
				.where(eq(palettes.appUserId, appUserId))
				.all();

			return row?.total ?? 0;
		},

		async createPalette(appUserId: string, input: PaletteInput) {
			const [row] = await database
				.insert(palettes)
				.values({ appUserId, ...input })
				.returning()
				.all();
			if (!row) throw new Error("D1 palette insert failed");

			return row;
		},

		async updatePalette(
			appUserId: string,
			id: string,
			input: PaletteInput,
		): Promise<PaletteRow | null> {
			const [row] = await database
				.update(palettes)
				.set({ ...input, updatedAt: sql`CURRENT_TIMESTAMP` })
				.where(ownPalette(appUserId, id))
				.returning()
				.all();

			return row ?? null;
		},

		async deletePalette(appUserId: string, id: string) {
			await database.delete(palettes).where(ownPalette(appUserId, id)).run();
		},
	};
}

export type AppearanceRepository = ReturnType<
	typeof createAppearanceRepository
>;
