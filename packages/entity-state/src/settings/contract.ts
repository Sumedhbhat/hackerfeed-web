import { oc } from "@orpc/contract";
import { settingsSchema, settingsUpdateInputSchema } from "./models";

export const settingsContract = {
	get: oc.output(settingsSchema),
	update: oc.input(settingsUpdateInputSchema).output(settingsSchema),
};
