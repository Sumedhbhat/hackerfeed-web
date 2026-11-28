import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	accountOutputSchema,
	paletteIdInputSchema,
	paletteInputSchema,
	paletteListOutputSchema,
	paletteSchema,
	paletteUpdateInputSchema,
	preferencesUpdateInputSchema,
} from "./models";

export const accountContract = {
	me: oc.output(accountOutputSchema),
};

export const preferencesContract = {
	update: oc.input(preferencesUpdateInputSchema).output(accountOutputSchema),
};

export const palettesContract = {
	list: oc.output(paletteListOutputSchema),
	create: oc.input(paletteInputSchema).output(paletteSchema),
	update: oc.input(paletteUpdateInputSchema).output(paletteSchema),
	delete: oc.input(paletteIdInputSchema).output(z.void()),
};
