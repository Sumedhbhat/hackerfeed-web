import type { hfOrganizations } from "@hackerfeed/entity-state/tables";
import { ingestedTimestamps } from "../defaults";
import { type DailyPaper, dailyPapers } from "./daily-papers";

export type Organization = typeof hfOrganizations.$inferSelect;

export const organizationId = (hfOrganizationId: string) =>
	`demo-org-${hfOrganizationId}`;

export const createFrom = (
	organization: NonNullable<DailyPaper["organization"]>,
	fields: Partial<Organization> = {},
): Organization => ({
	id: organizationId(organization.id),
	hfOrganizationId: organization.id,
	name: organization.name,
	fullname: organization.fullname,
	...ingestedTimestamps,
	...fields,
});

export const rows: Organization[] = [
	...new Map(
		dailyPapers
			.map((paper) => paper.organization)
			.filter((organization) => organization !== null)
			.map((organization) => [organization.id, createFrom(organization)]),
	).values(),
];
