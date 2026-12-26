import { ErrorReporter, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { paperEditionInputSchema, paperEditionOutputSchema } from "./models";

export class PaperNotFound extends Schema.TaggedError<PaperNotFound>()(
	"PaperNotFound",
	{ arxivId: Schema.String },
) {
	readonly [ErrorReporter.ignore] = true;
}

export const papersRpcs = RpcGroup.make(
	Rpc.make("papers.edition", {
		payload: paperEditionInputSchema,
		success: paperEditionOutputSchema,
	}),
);
