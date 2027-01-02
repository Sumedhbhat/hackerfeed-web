import { createFileRoute } from "@tanstack/react-router";
import { AlertsPage } from "#/components/pages/AlertsPage";
import { titleHead } from "#/lib/page-title";

export const Route = createFileRoute("/alerts")({
	head: () => titleHead("Alerts"),
	component: AlertsPage,
});
