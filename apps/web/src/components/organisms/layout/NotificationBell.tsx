import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { BadgedIcon } from "@hackerfeed/ui/molecules/BadgedIcon";
import { Bell } from "lucide-react";
import { useAuthSession } from "#/hooks/useAuthSession";
import { useNotificationInbox } from "#/hooks/useNotifications";

export default function NotificationBell() {
	const { user } = useAuthSession();
	const { data } = useNotificationInbox();
	if (!user) return null;

	const unread = data?.unreadCount ?? 0;
	const label =
		unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
	return (
		<BadgedIcon count={unread}>
			<ButtonLink
				to="/notifications"
				variant="icon"
				aria-label={label}
				title={label}
			>
				<Bell size={16} aria-hidden="true" />
			</ButtonLink>
		</BadgedIcon>
	);
}
