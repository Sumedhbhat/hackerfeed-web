import type { HuggingFaceOrganization } from "@hackerfeed/entity-state/papers/huggingface";
import type { hfOrganizations } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "./daily-papers";

export type Organization = typeof hfOrganizations.$inferSelect;

export const organizationId = (hfOrganizationId: string) =>
	`demo-org-${hfOrganizationId}`;

export const createFrom = (
	organization: HuggingFaceOrganization,
	fields: Partial<Organization> = {},
): Organization => ({
	id: organizationId(organization.hfOrganizationId),
	...organization,
	...ingestedTimestamps,
	...fields,
});

export const rows: Organization[] = [
	...new Map(
		dailyPapers
			.map(({ paper }) => paper.organization)
			.filter((organization) => organization !== null)
			.map((organization) => [
				organization.hfOrganizationId,
				createFrom(organization),
			]),
	).values(),
];
