import { Exit, Schema } from "effect";
import { expect, it } from "vitest";
import { isoDateTime } from "./strings";

const accepts = (value: string) =>
	Exit.isSuccess(Schema.decodeUnknownExit(isoDateTime)(value));

it.each(["2026-07-01T00:00:00.000Z", "2028-02-29T23:59:59Z"])(
	"accepts %s",
	(value) => {
		expect(accepts(value)).toBe(true);
	},
);

it.each([
	"2026-02-30T00:00:00.000Z",
	"2026-07-01T24:00:00.000Z",
	"2026-13-01T00:00:00.000Z",
	"2026-07-01",
])("rejects %s", (value) => {
	expect(accepts(value)).toBe(false);
});
