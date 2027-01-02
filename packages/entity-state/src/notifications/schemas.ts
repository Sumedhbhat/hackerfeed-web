import { Schema } from "effect";
import { isoDateTime } from "../strings";
import {
	isDigestTime,
	isPushServiceEndpoint,
	isTimeZone,
	notificationKinds,
} from "./models";

export const digestTimeSchema = Schema.String.check(
	Schema.makeFilter((value) => isDigestTime(value) || "Use a time like 08:00"),
);

export const timeZoneSchema = Schema.String.check(
	Schema.isBetweenLength(1, 64),
	Schema.makeFilter((value) => isTimeZone(value) || "Unknown time zone"),
);

const countSchema = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

export const notificationScheduleSchema = Schema.Struct({
	nextDigestAt: Schema.NullOr(isoDateTime),
});

export const notificationSchema = Schema.Struct({
	id: Schema.String,
	kind: Schema.Literals(notificationKinds),
	editionDate: Schema.String,
	paperCount: countSchema,
	createdAt: isoDateTime,
	read: Schema.Boolean,
});

export const notificationListOutputSchema = Schema.Struct({
	items: Schema.mutable(Schema.Array(notificationSchema)),
	unreadCount: countSchema,
});

export const markNotificationsReadInputSchema = Schema.Struct({
	through: isoDateTime,
});

export const pushSubscriptionInputSchema = Schema.Struct({
	endpoint: Schema.String.check(
		Schema.isMaxLength(2048),
		Schema.makeFilter(
			(value) => isPushServiceEndpoint(value) || "Not a browser push service",
		),
	),
});
