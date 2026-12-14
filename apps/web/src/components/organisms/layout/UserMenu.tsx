import { Skeleton } from "@autoskeleton/react";
import { Avatar } from "@hackerfeed/ui/atoms/Avatar";
import { ButtonLink } from "@hackerfeed/ui/atoms/Button";
import { MenuItem, MenuLinkItem } from "@hackerfeed/ui/atoms/Menu";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { DropdownMenu } from "@hackerfeed/ui/molecules/DropdownMenu";
import { ChartColumn, LogOut, Settings, User } from "lucide-react";
import { useUserMenu } from "#/hooks/useUserMenu";
import {
	SESSION_USER_PLACEHOLDER,
	sessionUserInitials,
	sessionUserName,
} from "#/lib/auth/session-user";

export default function UserMenu() {
	const { user, isLoading, signOut } = useUserMenu();

	if (!isLoading && !user) {
		return (
			<ButtonLink to="/profile" variant="icon" aria-label="Profile">
				<User size={16} aria-hidden="true" />
			</ButtonLink>
		);
	}

	return (
		<Skeleton data={user} placeholder={SESSION_USER_PLACEHOLDER}>
			{(shown) => (
				<DropdownMenu
					triggerLabel={`${sessionUserInitials(shown)}, user menu`}
					trigger={
						<Avatar
							name={sessionUserName(shown)}
							initials={sessionUserInitials(shown)}
							imageUrl={shown.profilePictureUrl}
						/>
					}
					header={
						<>
							<Avatar
								name={sessionUserName(shown)}
								initials={sessionUserInitials(shown)}
								imageUrl={shown.profilePictureUrl}
								size="md"
							/>
							<Stack gap="none" grow>
								<Text as="div" weight="semibold" breakAnywhere>
									{sessionUserName(shown)}
								</Text>
								<Text as="div" size="xs" tone="soft" breakAnywhere>
									{shown.email}
								</Text>
							</Stack>
						</>
					}
				>
					<MenuLinkItem to="/profile">
						<User size={15} aria-hidden="true" />
						Profile
					</MenuLinkItem>
					<MenuLinkItem to="/analytics">
						<ChartColumn size={15} aria-hidden="true" />
						Analytics
					</MenuLinkItem>
					<MenuLinkItem to="/settings">
						<Settings size={15} aria-hidden="true" />
						Settings
					</MenuLinkItem>
					<MenuItem onClick={() => signOut()}>
						<LogOut size={15} aria-hidden="true" />
						{import.meta.env.VITE_DEMO_DATA === "true"
							? "Reset demo"
							: "Log out"}
					</MenuItem>
				</DropdownMenu>
			)}
		</Skeleton>
	);
}
