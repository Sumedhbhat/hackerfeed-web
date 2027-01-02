import { DEFAULT_FEED_SETTINGS } from "@hackerfeed/entity-state/feed";
import type {
	SettingChange,
	Settings,
} from "@hackerfeed/entity-state/settings";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthSession } from "./useAuthSession";
import {
	SAVE_SETTINGS_KEY,
	saveSettingsOptions,
	settingsQueryKey,
	useSettings,
} from "./useSettings";

type FeedSettings = Pick<Settings, keyof typeof DEFAULT_FEED_SETTINGS>;
type FeedSettingChange = Extract<
	SettingChange,
	{ name: keyof typeof DEFAULT_FEED_SETTINGS }
>;

/** What the reader's feed is made of. A change shows at once; a failed save puts the old choice back. */
export function useFeedSettings() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = settingsQueryKey(user?.id);
	const { data } = useSettings();
	const settings: FeedSettings = data ?? DEFAULT_FEED_SETTINGS;

	const isLastSave = () =>
		queryClient.isMutating({ mutationKey: SAVE_SETTINGS_KEY }) === 1;

	const save = useMutation({
		...saveSettingsOptions,
		onMutate: async (changes) => {
			await queryClient.cancelQueries({ queryKey });
			const previous = queryClient.getQueryData<Settings>(queryKey);
			if (previous)
				queryClient.setQueryData<Settings>(queryKey, {
					...previous,
					...Object.fromEntries(
						changes.map(({ name, value }) => [name, value]),
					),
				});
			return { previous };
		},
		onSuccess: (saved) => {
			if (isLastSave()) queryClient.setQueryData(queryKey, saved);
		},
		onError: (_error, _changes, context) => {
			if (!isLastSave()) return;
			queryClient.setQueryData(queryKey, context?.previous);
			return queryClient.invalidateQueries({ queryKey });
		},
	});

	return {
		settings,
		change: (change: FeedSettingChange) => save.mutate([change]),
	};
}
