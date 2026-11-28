const serverTraceIds = new WeakMap<object, string>();

/** Records the Worker's trace ID for an error from a request that reached it. */
export function attachServerTraceId(
	error: unknown,
	traceId: string | undefined,
) {
	if (traceId && typeof error === "object" && error !== null)
		serverTraceIds.set(error, traceId);
}

export function getServerTraceId(error: unknown): string | undefined {
	return typeof error === "object" && error !== null
		? serverTraceIds.get(error)
		: undefined;
}
