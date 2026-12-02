import { authed } from "@hackerfeed/api-auth";
import { createHuggingFacePaperFeedService } from "./service";

export const papersController = {
	edition: authed.papers.edition.handler(({ context, input }) =>
		createHuggingFacePaperFeedService(context.database).getEdition(
			input.editionDate,
		),
	),
};
