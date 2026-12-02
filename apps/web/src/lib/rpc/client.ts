import { createORPCClient } from "@orpc/client";
import { env } from "#/env";
import { getApiHeaders } from "#/lib/auth/authkit";
import { type ApiClient, type ApiLink, createHttpLink } from "./http-link";

// Dynamic import keeps fixtures out of production chunks.
const demoLink: ApiLink = {
	call: async (path, input) =>
		(await import("./demo")).callDemoApi(path, input),
};

let client: ApiClient | undefined;

/** The app's one API client, so calls made together can share a request. */
export function getApiClient(): ApiClient {
	client ??= createORPCClient(
		import.meta.env.VITE_DEMO_DATA === "true"
			? demoLink
			: createHttpLink(env.VITE_API_URL, getApiHeaders),
	);
	return client;
}
