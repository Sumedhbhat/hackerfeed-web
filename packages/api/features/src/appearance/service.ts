import type { DatabaseContext } from "@hackerfeed/api-database/client";
import {
	type Account,
	BUILT_IN_PALETTES,
	DEFAULT_PALETTE,
	MAX_PALETTES_PER_USER,
	type Palette,
	type PaletteInput,
	type PreferencesUpdateInput,
} from "@hackerfeed/entity-state/appearance";
import { DEFAULT_CHAT_PROVIDER } from "@hackerfeed/entity-state/chat-providers";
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

	async function findPalette(appUserId: string, id: string) {
		const builtIn = findBuiltIn(id);
		if (builtIn) return builtIn;
		const row = await appearance.getPalette(appUserId, id);
		return row ? toPalette(row) : null;
	}

	async function getAccountFor(appUserId: string): Promise<Account> {
		const row = await appearance.getPreferences(appUserId);
		const palette = row?.paletteId
			? await findPalette(appUserId, row.paletteId)
			: null;

		return {
			preferences: {
				mode: row?.mode ?? "auto",
				palette: palette ?? DEFAULT_PALETTE,
				chatProvider: row?.chatProvider ?? DEFAULT_CHAT_PROVIDER,
				saved: row !== null,
			},
		};
	}

	return {
		getAccount(appUserId: string) {
			return getAccountFor(appUserId);
		},

		async updatePreferences(
			appUserId: string,
			changes: PreferencesUpdateInput,
		) {
			if (
				changes.paletteId &&
				!(await findPalette(appUserId, changes.paletteId))
			)
				throw new PaletteNotFoundError();

			await appearance.savePreferences(appUserId, changes);
			return getAccountFor(appUserId);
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
