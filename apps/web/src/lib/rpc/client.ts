import {
	type ApiClient,
	createApiClient,
} from "@hackerfeed/entity-state/client";
import { env } from "#/env";
import { getApiHeaders } from "#/lib/auth/authkit";

export type { ApiClient } from "@hackerfeed/entity-state/client";

// Dynamic imports keep Effect out of the first bundle, and fixtures out of
// production altogether.
const loadCall = async () =>
	import.meta.env.VITE_DEMO_DATA === "true"
		? (await import("./demo")).createDemoCall()
		: (await import("./http-call")).createHttpCall(
				env.VITE_API_URL,
				getApiHeaders,
			);

let call: ReturnType<typeof loadCall> | undefined;

function getCall() {
	call ??= loadCall().catch((error) => {
		call = undefined;
		throw error;
	});
	return call;
}

let client: ApiClient | undefined;

/** The app's one API client, so calls made together can share a request. */
export function getApiClient(): ApiClient {
	client ??= createApiClient(async (tag, input, options) =>
		(await getCall())(tag, input, options),
	);
	return client;
}
