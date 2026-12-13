import type {
	NotificationList,
	NotificationSettings,
	NotificationSettingsInput,
} from "@hackerfeed/entity-state/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
	disablePush,
	enablePush,
	type PushState,
	readPushState,
} from "#/lib/notifications/push";
import { deviceTimeZone } from "#/lib/notifications/time";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";

const inboxKey = (userId: string | undefined) =>
	["notifications", userId ?? null] as const;
const settingsKey = (userId: string | undefined) =>
	["notification-settings", userId ?? null] as const;

const INBOX_REFRESH_MS = 5 * 60_000;

/** The reader's notifications, refreshed every few minutes while the tab is open. */
export function useNotificationInbox() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = inboxKey(user?.id);
	const query = useQuery({
		queryKey,
		queryFn: () => getApiClient().notifications.list(),
		enabled: Boolean(user),
		refetchInterval: INBOX_REFRESH_MS,
	});
	const markRead = useMutation({
		mutationFn: (through: string) =>
			getApiClient().notifications.markRead({ through }),
		onMutate: (through) =>
			queryClient.setQueryData<NotificationList>(queryKey, (inbox) =>
				inbox
					? {
							items: inbox.items.map((item) =>
								item.createdAt <= through ? { ...item, read: true } : item,
							),
							unreadCount: inbox.items.filter(
								(item) => !item.read && item.createdAt > through,
							).length,
						}
					: inbox,
			),
		onSettled: () => queryClient.invalidateQueries({ queryKey }),
		meta: { notifyOnError: false },
	});

	return { ...query, markRead: markRead.mutate };
}

/** Notification settings, with the zone they use: the saved one, else this device's. */
export function useNotificationSettings() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = settingsKey(user?.id);
	const query = useQuery({
		queryKey,
		queryFn: () => getApiClient().notifications.settings(),
		enabled: Boolean(user),
	});
	const save = useMutation({
		mutationKey: ["notification-settings", "update"],
		scope: { id: "notification-settings" },
		mutationFn: (input: NotificationSettingsInput) =>
			getApiClient().notifications.updateSettings(input),
		onMutate: async (input) => {
			await queryClient.cancelQueries({ queryKey });
			const previous = queryClient.getQueryData<NotificationSettings>(queryKey);
			if (previous)
				queryClient.setQueryData<NotificationSettings>(queryKey, {
					...previous,
					...input,
					nextDigestAt:
						input.mode === "digest" &&
						input.digestTime === previous.digestTime &&
						input.timeZone === previous.timeZone
							? previous.nextDigestAt
							: null,
				});
			return { previous };
		},
		onSuccess: (settings) =>
			queryClient.setQueryData<NotificationSettings>(queryKey, settings),
		onError: (_error, _input, context) => {
			if (context?.previous)
				queryClient.setQueryData(queryKey, context.previous);
			return queryClient.invalidateQueries({ queryKey });
		},
	});
	const [device] = useState(deviceTimeZone);

	return {
		settings: query.data,
		isPending: query.isPending,
		isError: query.isError,
		refetch: query.refetch,
		deviceTimeZone: device,
		timeZone: query.data?.timeZone ?? device,
		saving: save.isPending,
		save: save.mutate,
	};
}

const checkPush = () => readPushState().catch(() => "error" as const);

/** Push notifications on this browser. `error` means its state couldn't be read; `recheck` tries again. */
export function usePushNotifications() {
	const { user } = useAuthSession();
	const [state, setState] = useState<PushState | "checking" | "error">(
		"checking",
	);

	useEffect(() => {
		if (!user) return;
		let current = true;
		checkPush().then((next) => {
			if (current) setState(next);
		});
		return () => {
			current = false;
		};
	}, [user]);

	const change = useMutation({
		mutationFn: (on: boolean) => (on ? enablePush() : disablePush()),
		onSuccess: setState,
	});

	return {
		state,
		busy: change.isPending,
		setEnabled: change.mutate,
		recheck: () => {
			setState("checking");
			void checkPush().then(setState);
		},
	};
}
