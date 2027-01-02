import { oc } from "@orpc/contract";
import { z } from "zod";
import {
	rssFeedAddedSchema,
	rssFeedCheckSchema,
	rssFeedIdInputSchema,
	rssFeedSchema,
	rssFeedUpdateInputSchema,
	rssFeedUrlInputSchema,
	rssItemSchema,
} from "./models";

export const rssFeedsContract = {
	list: oc.output(z.array(rssFeedSchema)),
	verify: oc.input(rssFeedUrlInputSchema).output(rssFeedCheckSchema),
	add: oc.input(rssFeedUrlInputSchema).output(rssFeedAddedSchema),
	update: oc.input(rssFeedUpdateInputSchema).output(rssFeedSchema),
	refresh: oc.input(rssFeedIdInputSchema).output(rssFeedSchema),
	remove: oc.input(rssFeedIdInputSchema).output(z.void()),
	items: oc.output(z.array(rssItemSchema)),
};
