import { forgetThisDeviceForPush } from "#/lib/notifications/push";
import { signOut, useAuthSession } from "./useAuthSession";

function signOutOfDevice() {
	void forgetThisDeviceForPush().finally(signOut);
}

export type UseUserMenuReturn = {
	user: ReturnType<typeof useAuthSession>["user"];
	isLoading: boolean;
	signOut: () => void;
};

export function useUserMenu(): UseUserMenuReturn {
	const { user, isLoading } = useAuthSession();
	return { user, isLoading, signOut: signOutOfDevice };
}
