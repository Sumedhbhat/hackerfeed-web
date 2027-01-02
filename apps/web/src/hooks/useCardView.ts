import type { SettingChange } from "@hackerfeed/entity-state/settings";
import {
	useMutation,
	useMutationState,
	useQueryClient,
} from "@tanstack/react-query";
import { useAuthSession } from "./useAuthSession";
import {
	SAVE_SETTINGS_KEY,
	saveSettingsOptions,
	settingsQueryKey,
	useSettings,
} from "./useSettings";

const SAVE_CARD_VIEW_KEY = [...SAVE_SETTINGS_KEY, "cardView"] as const;

export function useCardView() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = settingsQueryKey(user?.id);
	const { data: settings, isError, refetch } = useSettings();
	const saving = useMutationState({
		filters: { mutationKey: SAVE_CARD_VIEW_KEY, status: "pending" },
		select: (mutation) => mutation.state.variables as boolean,
	});
	const save = useMutation({
		...saveSettingsOptions,
		mutationKey: SAVE_CARD_VIEW_KEY,
		mutationFn: (value: boolean) => {
			const change: SettingChange = { name: "cardView", value };
			return saveSettingsOptions.mutationFn([change]);
		},
		onMutate: () => queryClient.cancelQueries({ queryKey }),
		onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
		onError: () => queryClient.invalidateQueries({ queryKey }),
	});

	return {
		cardView: saving.at(-1) ?? settings?.cardView,
		setCardView: save.mutate,
		isError,
		refetch,
	};
}
