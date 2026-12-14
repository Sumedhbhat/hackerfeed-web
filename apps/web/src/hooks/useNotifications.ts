import type {
	NotificationList,
	NotificationMode,
	NotificationSchedule,
} from "@hackerfeed/entity-state/notifications";
import type {
	SettingChange,
	Settings,
} from "@hackerfeed/entity-state/settings";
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
import {
	saveSettingsOptions,
	settingsQueryKey,
	useSettings,
} from "./useSettings";

const inboxKey = (userId: string | undefined) =>
	["notifications", userId ?? null] as const;
const scheduleKey = (userId: string | undefined) =>
	["notification-schedule", userId ?? null] as const;

export type NotificationChange = Extract<
	SettingChange,
	{ name: "paperNotifications" | "digestTime" | "timeZone" }
>;

export type NotificationSettings = {
	mode: NotificationMode;
	digestTime: string;
	timeZone: string | null;
	nextDigestAt: string | null;
};

function withChanges(settings: Settings, changes: SettingChange[]) {
	const next = { ...settings };
	for (const change of changes) {
		if (change.name === "paperNotifications")
			next.paperNotifications = change.value;
		else if (change.name === "digestTime") next.digestTime = change.value;
		else if (change.name === "timeZone") next.timeZone = change.value;
	}
	return next;
}

const INBOX_REFRESH_MS = 5 * 60_000;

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

export function useNotificationSettings() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const settingsKey = settingsQueryKey(user?.id);
	const nextDigestKey = scheduleKey(user?.id);
	const query = useSettings();
	const digest = query.data?.paperNotifications === "digest";
	const schedule = useQuery({
		queryKey: nextDigestKey,
		queryFn: () => getApiClient().notifications.schedule(),
		enabled: Boolean(user) && digest,
	});
	const save = useMutation({
		...saveSettingsOptions,
		onMutate: async (changes) => {
			await queryClient.cancelQueries({ queryKey: settingsKey });
			const previous = queryClient.getQueryData<Settings>(settingsKey);
			if (previous)
				queryClient.setQueryData<Settings>(
					settingsKey,
					withChanges(previous, changes),
				);
			queryClient.setQueryData<NotificationSchedule>(nextDigestKey, {
				nextDigestAt: null,
			});
			return { previous };
		},
		onSuccess: (settings) => {
			queryClient.setQueryData<Settings>(settingsKey, settings);
			return queryClient.invalidateQueries({ queryKey: nextDigestKey });
		},
		onError: (_error, _changes, context) => {
			if (context?.previous)
				queryClient.setQueryData(settingsKey, context.previous);
			return Promise.all([
				queryClient.invalidateQueries({ queryKey: settingsKey }),
				queryClient.invalidateQueries({ queryKey: nextDigestKey }),
			]);
		},
	});
	const [device] = useState(deviceTimeZone);
	const data = query.data;
	const timeZone = data?.timeZone ?? device;

	return {
		settings: data
			? ({
					mode: data.paperNotifications,
					digestTime: data.digestTime,
					timeZone: data.timeZone,
					nextDigestAt: schedule.data?.nextDigestAt ?? null,
				} satisfies NotificationSettings)
			: undefined,
		isPending: query.isPending,
		isError: query.isError,
		refetch: query.refetch,
		deviceTimeZone: device,
		timeZone,
		saving: save.isPending,
		save: (changes: NotificationChange[], options?: { onError?: () => void }) =>
			save.mutate(
				data?.timeZone || changes.some((change) => change.name === "timeZone")
					? changes
					: [...changes, { name: "timeZone", value: timeZone }],
				options,
			),
	};
}

const checkPush = () => readPushState().catch(() => "error" as const);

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
