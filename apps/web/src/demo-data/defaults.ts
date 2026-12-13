import papersSnapshot from "./snapshot/papers.json" with { type: "json" };

export const DEMO_DATE: string = papersSnapshot.editionDate;

/** `time` ("HH:MM:SS") on the demo day, as the ISO string ingestion writes. */
export const isoAt = (time: string) => `${DEMO_DATE}T${time}.000Z`;

/** `time` on the demo day, in SQLite's CURRENT_TIMESTAMP format. */
export const sqliteAt = (time: string) => `${DEMO_DATE} ${time}`;

export const INGESTED_AT = isoAt("00:30:00");

export const ingestedTimestamps = {
	createdAt: INGESTED_AT,
	updatedAt: INGESTED_AT,
};

/** `time` on the demo day, in Unix seconds like Hacker News items. */
export const unixAt = (time: string) => Date.parse(isoAt(time)) / 1000;

let lastHnItemId = 0;

/** Hacker News stories and comments share one id sequence, as on the live site. */
export const nextHnItemId = () => ++lastHnItemId;
