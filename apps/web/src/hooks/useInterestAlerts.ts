import type {
	AlertFeedback,
	UpdateAlertSettingsInput,
} from "@hackerfeed/entity-state/interest-alerts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";
import { useFeatureFlag } from "./useFeatureFlags";

const ALERTS_KEY = ["interest-alerts"] as const;
const NOTIFICATIONS_KEY = ["notifications"] as const;
const OVERVIEW_KEY = [...ALERTS_KEY, "overview"] as const;

function useAlertsQueryEnabled() {
	const { user } = useAuthSession();
	return {
		enabled: useFeatureFlag("interestAlerts") && Boolean(user),
		userId: user?.id ?? null,
	};
}

export function useInterestOverview() {
	const { enabled, userId } = useAlertsQueryEnabled();
	return useQuery({
		queryKey: [...OVERVIEW_KEY, userId],
		queryFn: () => getApiClient().interestAlerts.overview(),
		enabled,
	});
}

export function useInterestAlertActions() {
	const queryClient = useQueryClient();
	const refresh =
		(...keys: (readonly string[])[]) =>
		() =>
			Promise.all(
				keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
			);
	const api = () => getApiClient().interestAlerts;

	return {
		updateSettings: useMutation({
			mutationFn: (changes: UpdateAlertSettingsInput) =>
				api().updateSettings(changes),
			onSettled: refresh(OVERVIEW_KEY),
		}),
		saveTopic: useMutation({
			mutationFn: (topic: { label: string; status: "followed" | "muted" }) =>
				api().saveTopic(topic),
			onSettled: refresh(OVERVIEW_KEY),
		}),
		removeTopic: useMutation({
			mutationFn: (id: string) => api().removeTopic({ id }),
			onSettled: refresh(OVERVIEW_KEY),
		}),
		feedback: useMutation({
			mutationFn: (input: { id: string; feedback: AlertFeedback | null }) =>
				api().feedback(input),
			onSettled: refresh(NOTIFICATIONS_KEY),
		}),
		opened: useMutation({
			mutationFn: (id: string) => api().opened({ id }),
			onSettled: refresh(NOTIFICATIONS_KEY, OVERVIEW_KEY),
			meta: { notifyOnError: false },
		}),
	};
}
