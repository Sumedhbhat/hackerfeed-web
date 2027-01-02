import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	paletteIdInputSchema,
	paletteInputSchema,
	paletteListOutputSchema,
	paletteSchema,
	paletteUpdateInputSchema,
} from "./models";

export const palettesContract = {
	list: oc.output(paletteListOutputSchema),
	create: oc.input(paletteInputSchema).output(paletteSchema),
	update: oc.input(paletteUpdateInputSchema).output(paletteSchema),
	delete: oc.input(paletteIdInputSchema).output(z.void()),
};
