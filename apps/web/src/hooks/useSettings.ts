import type { SettingChange } from "@hackerfeed/entity-state/settings";
import { useQuery } from "@tanstack/react-query";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";

export const settingsQueryKey = (userId: string | undefined) =>
	["settings", userId ?? null] as const;

export const SAVE_SETTINGS_KEY = ["settings", "update"] as const;

export const saveSettingsOptions = {
	mutationKey: SAVE_SETTINGS_KEY,
	scope: { id: "settings" },
	mutationFn: (changes: SettingChange[]) =>
		getApiClient().settings.update({ changes }),
};

export function useSettings() {
	const { user } = useAuthSession();
	return useQuery({
		queryKey: settingsQueryKey(user?.id),
		queryFn: () => getApiClient().settings.get(),
		enabled: Boolean(user),
		retry: 1,
	});
}
