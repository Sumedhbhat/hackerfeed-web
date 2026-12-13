import type { hfOrganizations } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { dailyPapers } from "../entities/daily-papers";

type Organization = typeof hfOrganizations.$inferSelect;

export const organizationId = (hfOrganizationId: string) =>
	`demo-org-${hfOrganizationId}`;

export const organizationRows: Organization[] = [
	...new Map(
		dailyPapers
			.map((paper) => paper.organization)
			.filter((org) => org !== null)
			.map((org): [string, Organization] => [
				org.id,
				{
					id: organizationId(org.id),
					hfOrganizationId: org.id,
					name: org.name,
					fullname: org.fullname,
					...ingestedTimestamps,
				},
			]),
	).values(),
];
