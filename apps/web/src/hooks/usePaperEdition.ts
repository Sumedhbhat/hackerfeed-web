import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getApiClient } from "#/lib/rpc/client";

export function usePaperEdition(editionDate?: string) {
	return useQuery({
		queryKey: ["papers", "edition", editionDate ?? "latest"],
		queryFn: () => getApiClient().papers.edition({ editionDate }),
		// Keep showing the current edition while another day loads, so the date
		// field and its focus stay put.
		placeholderData: keepPreviousData,
	});
}
