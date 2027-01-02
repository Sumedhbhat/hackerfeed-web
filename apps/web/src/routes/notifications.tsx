import { createFileRoute } from "@tanstack/react-router";
import { NotificationsPage } from "#/components/pages/NotificationsPage";
import { titleHead } from "#/lib/page-title";

export const Route = createFileRoute("/notifications")({
	head: () => titleHead("Notifications"),
	component: NotificationsPage,
});
