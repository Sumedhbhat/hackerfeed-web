import type { HackerNewsStoryRecord } from "@hackerfeed/entity-state/hacker-news";
import { reportError } from "@hackerfeed/error-policy";
import { useEffect, useRef } from "react";
import {
	hasCompletedLocalFavoritesMigration,
	markLocalFavoritesMigrationCompleted,
} from "#/lib/favorites/local-migration";
import { getFavorites } from "#/lib/favorites-store";
import { getApiClient } from "#/lib/rpc/client";
import { useAuthSession } from "./useAuthSession";

export async function getMigratableLocalFavorites(): Promise<
	HackerNewsStoryRecord[]
> {
	const favorites = getFavorites();
	if (favorites.length === 0) return [];
	const { isHackerNewsStory } = await import(
		"@hackerfeed/entity-state/favorites"
	);
	return favorites.filter((story) => isHackerNewsStory(story));
}

export function useLocalFavoritesMigration(): void {
	const { isLoading, user } = useAuthSession();
	const inFlightUserId = useRef<string | null>(null);
	const workosUserId = user?.id;

	useEffect(() => {
		if (
			isLoading ||
			!workosUserId ||
			inFlightUserId.current === workosUserId ||
			hasCompletedLocalFavoritesMigration(workosUserId)
		) {
			return;
		}

		const migrationWorkosUserId = workosUserId;
		inFlightUserId.current = migrationWorkosUserId;

		async function migrateLocalFavorites() {
			try {
				const stories = await getMigratableLocalFavorites();

				if (stories.length > 0) {
					await getApiClient().favorites.importLocal({
						stories,
					});
				}

				markLocalFavoritesMigrationCompleted(migrationWorkosUserId);
			} catch (error) {
				reportError("Local favorites migration failed", error, {
					action: "save",
					message:
						"Sorry, we couldn't move your saved stories to your account. We'll try again next time.",
					workosUserId: migrationWorkosUserId,
				});
			} finally {
				if (inFlightUserId.current === migrationWorkosUserId) {
					inFlightUserId.current = null;
				}
			}
		}

		void migrateLocalFavorites();
	}, [isLoading, workosUserId]);
}
