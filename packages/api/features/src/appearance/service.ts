import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	BUILT_IN_PALETTES,
	MAX_PALETTES_PER_USER,
	type Palette,
	type PaletteInput,
} from "@hackerfeed/entity-state/appearance";
import { InvalidInputError, NotFoundError } from "../errors";
import { createAppearanceRepository, type PaletteRow } from "./repository";

export class PaletteNotFoundError extends NotFoundError {
	constructor() {
		super("That palette was not found");
		this.name = "PaletteNotFoundError";
	}
}

export class PaletteLimitError extends InvalidInputError {
	constructor() {
		super(`You can keep up to ${MAX_PALETTES_PER_USER} palettes`);
		this.name = "PaletteLimitError";
	}
}

const toPalette = (row: PaletteRow): Palette => ({
	id: row.id,
	name: row.name,
	baseRole: row.baseRole,
	baseColor: row.baseColor,
	accentColor: row.accentColor,
	builtIn: false,
});

const findBuiltIn = (id: string) =>
	BUILT_IN_PALETTES.find((palette) => palette.id === id);

export function createAppearanceService(database: DatabaseContext) {
	const appearance = createAppearanceRepository(database);

	return {
		async findPalette(appUserId: string, id: string): Promise<Palette | null> {
			const builtIn = findBuiltIn(id);
			if (builtIn) return builtIn;
			const row = await appearance.getPalette(appUserId, id);
			return row ? toPalette(row) : null;
		},

		async listPalettes(appUserId: string): Promise<Palette[]> {
			const rows = await appearance.listPalettes(appUserId);
			return [...BUILT_IN_PALETTES, ...rows.map(toPalette)];
		},

		async createPalette(appUserId: string, input: PaletteInput) {
			if ((await appearance.countPalettes(appUserId)) >= MAX_PALETTES_PER_USER)
				throw new PaletteLimitError();

			return toPalette(await appearance.createPalette(appUserId, input));
		},

		async updatePalette(appUserId: string, id: string, input: PaletteInput) {
			const row = await appearance.updatePalette(appUserId, id, input);
			if (!row) throw new PaletteNotFoundError();

			return toPalette(row);
		},

		async deletePalette(appUserId: string, id: string) {
			await appearance.deletePalette(appUserId, id);
		},
	};
}
