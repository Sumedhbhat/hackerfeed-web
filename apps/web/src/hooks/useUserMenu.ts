import { signOut, useAuthSession } from "./useAuthSession";

export type UseUserMenuReturn = {
	user: ReturnType<typeof useAuthSession>["user"];
	isLoading: boolean;
	signOut: () => void;
};

export function useUserMenu(): UseUserMenuReturn {
	const { user, isLoading } = useAuthSession();
	return { user, isLoading, signOut };
}
