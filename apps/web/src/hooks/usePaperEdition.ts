import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createApiClient } from "#/lib/rpc/client";

export function usePaperEdition(editionDate?: string) {
	return useQuery({
		queryKey: ["papers", "edition", editionDate ?? "latest"],
		queryFn: () => createApiClient().papers.edition({ editionDate }),
		// Keep showing the current edition while another day loads, so the date
		// field and its focus stay put.
		placeholderData: keepPreviousData,
	});
}
