import type {
	accountOutputSchema,
	paletteColorsSchema,
	paletteInputSchema,
	paletteSchema,
	preferencesUpdateInputSchema,
} from "./schemas";

export const THEME_MODES = ["light", "dark", "auto"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const PALETTE_BASE_ROLES = ["background", "text"] as const;
export type PaletteBaseRole = (typeof PALETTE_BASE_ROLES)[number];

export type PaletteColors = typeof paletteColorsSchema.Type;
export type PaletteInput = typeof paletteInputSchema.Type;
export type Palette = typeof paletteSchema.Type;
export type Account = typeof accountOutputSchema.Type;
export type Preferences = Account["preferences"];
export type PreferencesUpdateInput = typeof preferencesUpdateInputSchema.Type;

export const DEFAULT_PALETTE = {
	id: "reading-room",
	name: "Reading room",
	baseRole: "background",
	baseColor: "#F6F7F4",
	accentColor: "#1E6B52",
	builtIn: true,
} as const satisfies Palette;

export const BUILT_IN_PALETTES: readonly Palette[] = [
	DEFAULT_PALETTE,
	{
		id: "ember",
		name: "Ember",
		baseRole: "background",
		baseColor: "#F9F7F4",
		accentColor: "#C25A28",
		builtIn: true,
	},
	{
		id: "iris",
		name: "Iris",
		baseRole: "background",
		baseColor: "#F8F7FC",
		accentColor: "#6D4AD9",
		builtIn: true,
	},
	{
		id: "midnight",
		name: "Midnight",
		baseRole: "background",
		baseColor: "#0F172A",
		accentColor: "#2BA3A3",
		builtIn: true,
	},
];

export const MAX_PALETTES_PER_USER = 24;
