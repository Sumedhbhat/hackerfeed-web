import { oc } from "@orpc/contract";
import { z } from "zod";

export const featureFlagsContract = {
	get: oc.output(z.record(z.string(), z.boolean())),
};
