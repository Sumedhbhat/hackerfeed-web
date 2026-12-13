export const DEMO_DATE = "2026-11-06";

export const isoAt = (time: string) => `${DEMO_DATE}T${time}.000Z`;

export const sqliteAt = (time: string) => `${DEMO_DATE} ${time}`;

export const INGESTED_AT = isoAt("00:30:00");

export const ingestedTimestamps = {
	createdAt: INGESTED_AT,
	updatedAt: INGESTED_AT,
};

export const unixAt = (time: string) => Date.parse(isoAt(time)) / 1000;

let lastHnItemId = 0;

export const nextHnItemId = () => ++lastHnItemId;
