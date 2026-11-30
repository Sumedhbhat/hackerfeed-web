import {
	type ApiClient,
	type ApiLink,
	createApiClient as createClient,
} from "@hackerfeed/api-client/rpc";
import { env } from "#/env";
import { getApiHeaders } from "#/lib/auth/authkit";

export function createApiClient(): ApiClient {
	return createClient({
		apiUrl: env.VITE_API_URL,
		auth: { getHeaders: getApiHeaders },
		link: import.meta.env.VITE_DEMO_DATA === "true" ? demoLink : undefined,
	});
}

// Dynamic import keeps fixtures out of production chunks.
const demoLink: ApiLink = {
	call: async (path, input) =>
		(await import("./demo")).callDemoApi(path, input),
};
