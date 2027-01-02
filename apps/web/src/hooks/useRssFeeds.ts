import type { RssFeed } from "@hackerfeed/entity-state/rss-feeds";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";

const rssKey = (userId: string | undefined) =>
	["rss-feeds", userId ?? null] as const;

/** The signed-in reader's feeds. */
export function useRssFeeds() {
	const { user } = useAuthSession();
	return useQuery({
		queryKey: [...rssKey(user?.id), "list"],
		queryFn: () => getApiClient().rssFeeds.list(),
		enabled: Boolean(user),
	});
}

/** The newest items of every feed the reader follows, newest first. */
export function useRssItems() {
	const { user } = useAuthSession();
	return useQuery({
		queryKey: [...rssKey(user?.id), "items"],
		queryFn: () => getApiClient().rssFeeds.items(),
		enabled: Boolean(user),
	});
}

function useInvalidateRss() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	return () =>
		queryClient.invalidateQueries({
			queryKey: rssKey(user?.id),
			refetchType: "all",
		});
}

export function useCheckRssFeed() {
	return useMutation({
		mutationFn: (url: string) => getApiClient().rssFeeds.verify({ url }),
		meta: { errorMessage: "Sorry, we couldn't check that feed." },
	});
}

export function useAddRssFeed() {
	const invalidate = useInvalidateRss();
	return useMutation({
		mutationFn: (url: string) => getApiClient().rssFeeds.add({ url }),
		onSuccess: (result) => (result.ok ? invalidate() : undefined),
	});
}

export function useRefreshRssFeeds() {
	const invalidate = useInvalidateRss();
	return useMutation({
		mutationFn: async (feeds: RssFeed[]) => {
			const results = await Promise.allSettled(
				feeds.map((feed) =>
					getApiClient().rssFeeds.refresh({ feedId: feed.id }),
				),
			);
			const failed = results.find((result) => result.status === "rejected");
			if (failed) throw failed.reason;
		},
		meta: { errorMessage: "Sorry, we couldn't refresh your feeds." },
		onSettled: invalidate,
	});
}

const SWITCH_FEED_KEY = ["rss-feeds", "update"];

export function useSetRssFeedEnabled() {
	const { user } = useAuthSession();
	const queryClient = useQueryClient();
	const queryKey = [...rssKey(user?.id), "list"];
	const invalidate = useInvalidateRss();
	return useMutation({
		mutationKey: SWITCH_FEED_KEY,
		scope: { id: "rss-feeds" },
		mutationFn: ({ id, enabled }: Pick<RssFeed, "id" | "enabled">) =>
			getApiClient().rssFeeds.update({ feedId: id, enabled }),
		onMutate: async ({ id, enabled }) => {
			await queryClient.cancelQueries({ queryKey });
			queryClient.setQueryData<RssFeed[]>(queryKey, (feeds) =>
				feeds?.map((feed) => (feed.id === id ? { ...feed, enabled } : feed)),
			);
		},
		onSettled: () =>
			queryClient.isMutating({ mutationKey: SWITCH_FEED_KEY }) === 1
				? invalidate()
				: undefined,
	});
}

export function useRemoveRssFeed() {
	const invalidate = useInvalidateRss();
	return useMutation({
		mutationFn: (feed: RssFeed) =>
			getApiClient().rssFeeds.remove({ feedId: feed.id }),
		meta: { errorAction: "remove" },
		onSettled: invalidate,
	});
}
