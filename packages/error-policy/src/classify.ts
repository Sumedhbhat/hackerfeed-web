import {
	COMMON_ORPC_ERROR_DEFS,
	type CommonORPCErrorCode,
	ORPCError,
} from "@orpc/client";

/** What kind of failure a thrown value is. */
export type ApiFailure =
	/** The request never reached the API: offline, DNS, CORS. */
	| { kind: "network" }
	/** The API answered with one of oRPC's common codes. */
	| { kind: "known"; code: CommonORPCErrorCode; status: number }
	/** The API answered with a code that isn't a common one. */
	| { kind: "unknown"; code: string; status: number }
	/** Anything else: a bug in our own code. */
	| { kind: "unexpected" };

function isCommonCode(code: string): code is CommonORPCErrorCode {
	return Object.hasOwn(COMMON_ORPC_ERROR_DEFS, code);
}

export function classifyApiError(error: unknown): ApiFailure {
	if (error instanceof TypeError) return { kind: "network" };
	if (error instanceof ORPCError) {
		const { code, status } = error;
		return isCommonCode(code)
			? { kind: "known", code, status }
			: { kind: "unknown", code, status };
	}
	return { kind: "unexpected" };
}
