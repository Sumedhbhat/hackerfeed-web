import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	rssFeedAddedSchema,
	rssFeedCheckSchema,
	rssFeedIdInputSchema,
	rssFeedSchema,
	rssFeedUrlInputSchema,
	rssItemSchema,
} from "./models";

export const rssFeedsContract = {
	list: oc.output(z.array(rssFeedSchema)),
	verify: oc.input(rssFeedUrlInputSchema).output(rssFeedCheckSchema),
	add: oc.input(rssFeedUrlInputSchema).output(rssFeedAddedSchema),
	refresh: oc.input(rssFeedIdInputSchema).output(rssFeedSchema),
	remove: oc.input(rssFeedIdInputSchema).output(z.void()),
	items: oc.output(z.array(rssItemSchema)),
};
