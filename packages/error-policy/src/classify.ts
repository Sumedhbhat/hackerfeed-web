/** What kind of failure a thrown value is. */
export type ApiFailure =
	/** The API couldn't be reached, or the connection dropped before it answered. */
	| { kind: "network" }
	/** The API turned the whole request away, before any procedure ran. */
	| { kind: "http"; status: number }
	/** A procedure failed with one of the errors in the contract, named by its tag. */
	| { kind: "api"; tag: string }
	/** Anything else: a bug in our own code. */
	| { kind: "unexpected" };

/** What an API call rejects with. The contract's own error, if any, is its `cause`. */
export class ApiError extends Error {
	readonly failure: ApiFailure;

	constructor(failure: ApiFailure, cause?: unknown) {
		super(
			cause instanceof Error && cause.message
				? cause.message
				: "HackerFeed API call failed",
			{ cause },
		);
		this.name = "ApiError";
		this.failure = failure;
	}
}

export function classifyApiError(error: unknown): ApiFailure {
	if (error instanceof ApiError) return error.failure;
	if (error instanceof TypeError) return { kind: "network" };
	return { kind: "unexpected" };
}
