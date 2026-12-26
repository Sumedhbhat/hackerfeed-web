import {
	BUILT_IN_PALETTES,
	type Palette,
	type PaletteInput,
	type ThemeMode,
} from "@hackerfeed/entity-state/appearance";
import {
	type ChatProviderId,
	DEFAULT_CHAT_PROVIDER,
} from "@hackerfeed/entity-state/chat-providers";
import type {
	SettingChange,
	Settings,
} from "@hackerfeed/entity-state/settings";
import {
	useIsMutating,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useStore } from "@tanstack/react-store";
import { Store } from "@tanstack/store";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
	type Appearance,
	appearanceStore,
	forgetLegacyMode,
	readCachedAppearance,
	readLegacyMode,
	showAppearance,
} from "#/lib/appearance/appearance";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";
import {
	SAVE_SETTINGS_KEY,
	saveSettingsOptions,
	settingsQueryKey,
	useSettings,
} from "./useSettings";

type SaveVariables = { changes: SettingChange[]; previous: Appearance };

export const chatProviderStore = new Store<ChatProviderId>(
	DEFAULT_CHAT_PROVIDER,
);

const shownBy = (settings: Settings): Appearance => ({
	mode: settings.theme,
	palette: settings.palette,
});

function useSaveAppearance() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = settingsQueryKey(user?.id);
	return useMutation({
		...saveSettingsOptions,
		mutationFn: ({ changes }: SaveVariables) =>
			saveSettingsOptions.mutationFn(changes),
		// A settings fetch already on its way would bring back the old choice.
		onMutate: () => queryClient.cancelQueries({ queryKey }),
		onSuccess: (settings) => queryClient.setQueryData(queryKey, settings),
		onError: (_error, { previous }) => {
			showAppearance(previous);
			// Later choices still saving decide what shows; the last failure falls back to the saved one.
			if (queryClient.isMutating({ mutationKey: SAVE_SETTINGS_KEY }) === 1) {
				const saved = queryClient.getQueryData<Settings>(queryKey);
				if (saved) chatProviderStore.setState(() => saved.chatProvider);
			}
			return queryClient.invalidateQueries({ queryKey });
		},
	});
}

export type UseAppearanceReturn = Appearance & {
	setMode: (mode: ThemeMode) => void;
	setPalette: (palette: Palette) => void;
};

/** The mode and palette on screen. Changes show at once and are saved to the account; a failed save puts the old look back. */
export function useAppearance(): UseAppearanceReturn {
	const appearance = useStore(appearanceStore, (state) => state);
	const { user } = useAuthSession();
	const save = useSaveAppearance();

	function change(next: Appearance, changes: SettingChange[]) {
		const previous = appearanceStore.state;
		showAppearance(next);
		if (user) save.mutate({ changes, previous });
	}

	return {
		...appearance,
		setMode: (mode) =>
			change({ ...appearanceStore.state, mode }, [
				{ name: "theme", value: mode },
			]),
		setPalette: (palette) =>
			change({ ...appearanceStore.state, palette }, [
				{ name: "palette", value: palette.id },
			]),
	};
}

/** The AI chat that story and paper links open. A change shows at once and is saved to the account; a failed save puts the old one back. */
export function useChatProvider() {
	const chatProvider = useStore(chatProviderStore, (state) => state);
	const { user } = useAuthSession();
	const save = useSaveAppearance();

	return {
		chatProvider,
		setChatProvider(next: ChatProviderId) {
			chatProviderStore.setState(() => next);
			if (user)
				save.mutate({
					changes: [{ name: "chatProvider", value: next }],
					previous: appearanceStore.state,
				});
		},
	};
}

/** Mounted once at the root: shows this device's cached look, then the account's, which always wins. */
export function useAppearanceSync() {
	const { data: settings } = useSettings();
	const save = useSaveAppearance();
	const migrated = useRef(false);

	useLayoutEffect(() => {
		const cached = readCachedAppearance();
		if (cached) showAppearance(cached);
	}, []);

	// Settings fetched before a change was saved must not undo that change.
	const saving = useIsMutating({ mutationKey: SAVE_SETTINGS_KEY }) > 0;
	useLayoutEffect(() => {
		if (!settings || saving) return;
		showAppearance(shownBy(settings));
		chatProviderStore.setState(() => settings.chatProvider);
	}, [settings, saving]);

	// The mode used to live only in this browser. Move it to an account that
	// has no preferences yet, once.
	const { mutate } = save;
	useEffect(() => {
		if (!settings || migrated.current) return;
		migrated.current = true;
		const legacyMode = readLegacyMode();
		if (!legacyMode) return;
		if (settings.saved) forgetLegacyMode();
		else
			mutate(
				{
					changes: [{ name: "theme", value: legacyMode }],
					previous: appearanceStore.state,
				},
				{ onSuccess: forgetLegacyMode },
			);
	}, [settings, mutate]);
}

/** The built-in palettes plus the reader's own, with the calls that change the reader's own. */
export function usePalettes() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = ["palettes", user?.id ?? null] as const;
	const refresh = () => queryClient.invalidateQueries({ queryKey });

	const { data } = useQuery({
		queryKey,
		queryFn: () => getApiClient().palettes.list(),
		enabled: Boolean(user),
	});
	const save = useMutation({
		mutationFn: ({ id, ...palette }: PaletteInput & { id?: string }) =>
			id
				? getApiClient().palettes.update({ id, ...palette })
				: getApiClient().palettes.create(palette),
		onSuccess: refresh,
	});
	const remove = useMutation({
		mutationFn: (id: string) => getApiClient().palettes.delete({ id }),
		meta: { errorAction: "remove" },
		// Deleting the palette in use puts the account back on the default.
		onSuccess: () =>
			Promise.all([
				refresh(),
				queryClient.invalidateQueries({
					queryKey: settingsQueryKey(user?.id),
				}),
			]),
	});

	return { palettes: data ?? BUILT_IN_PALETTES, save, remove };
}
