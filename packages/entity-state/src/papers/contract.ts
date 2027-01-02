import { ErrorReporter, Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { procedure } from "../errors";
import { paperEditionInputSchema, paperEditionOutputSchema } from "./models";

export class PaperNotFound extends Schema.TaggedError<PaperNotFound>()(
	"PaperNotFound",
	{ arxivId: Schema.String },
) {
	readonly [ErrorReporter.ignore] = true;
}

export const papersRpcs = RpcGroup.make(
	procedure("papers.edition", {
		payload: paperEditionInputSchema,
		success: paperEditionOutputSchema,
	}),
);
