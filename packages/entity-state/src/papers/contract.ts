import { oc } from "@orpc/contract";
import { paperEditionInputSchema, paperEditionOutputSchema } from "./models";

export const papersContract = {
	edition: oc.input(paperEditionInputSchema).output(paperEditionOutputSchema),
};
