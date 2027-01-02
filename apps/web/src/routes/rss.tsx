import { createFileRoute } from "@tanstack/react-router";
import { RssFeedsPage } from "#/components/pages/RssFeedsPage";
import { titleHead } from "#/lib/page-title";

export const Route = createFileRoute("/rss")({
	head: () => titleHead("RSS feeds"),
	component: RssFeedsPage,
});
