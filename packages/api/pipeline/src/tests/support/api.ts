import type { createFakeWorkos } from "@hackerfeed/api-auth/testing";
import { layerD1 } from "@hackerfeed/api-database/client";
import type { TestDatabase } from "@hackerfeed/api-database/testing";
import {
	type ApiClient,
	createApiClient,
} from "@hackerfeed/entity-state/client";
import type { Procedures } from "@hackerfeed/entity-state/contract";
import { createRpcCall } from "@hackerfeed/entity-state/rpc-call";
import { Effect, ErrorReporter } from "effect";
import { HttpEffect } from "effect/http";
import { type HttpApiConfig, httpApi, observability } from "../../http";

const API_ORIGIN = "https://api.hackerfeed.test";

/** Calls or answers as the API's wire format has them: one JSON value per line. */
export const toLines = (values: readonly unknown[]) =>
	values.map((value) => `${JSON.stringify(value)}\n`).join("");
export const fromLines = (text: string): unknown[] =>
	text
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line));

/** `answerTo` a call whose input the contract doesn't allow. A crash answers the same, but is reported. */
export const INVALID_INPUT = {
	exit: {
		_tag: "Failure",
		cause: [{ _tag: "Die", defect: { _tag: "InternalError" } }],
	},
	reported: [],
};

export const createHandler = (
	config: HttpApiConfig,
	reported: unknown[] = [],
) => {
	const recorder = ErrorReporter.make(({ error }) => {
		reported.push(error);
	});
	return HttpEffect.toWebHandler(
		httpApi(config).pipe(
			Effect.provide(
				ErrorReporter.layer([recorder], { mergeWithExisting: true }),
			),
			Effect.provide(observability),
		),
	);
};

/**
 * The API as the browser reaches it through apps/api: real auth, routing
 * and RPC over HTTP. apps/api's origin check is tested in apps/api.
 */
export function createTestApi(
	workos: ReturnType<typeof createFakeWorkos>,
	database: TestDatabase,
) {
	const reported: unknown[] = [];
	const handle = createHandler(
		{
			workos: { apiHostname: workos.apiHostname, clientId: workos.clientId },
			database: layerD1(database.$client),
		},
		reported,
	);

	function request(
		path: string,
		{ token, ...init }: RequestInit & { token?: string } = {},
	) {
		const headers = new Headers(init.headers);
		if (token) headers.set("Authorization", `Bearer ${token}`);
		return handle(new Request(`${API_ORIGIN}${path}`, { ...init, headers }));
	}

	return {
		request,
		/** What the API answers this call, without our client checking it first. */
		async answerTo(
			workosUserId: string,
			tag: Procedures["_tag"],
			payload: unknown,
		) {
			const response = await request("/api/rpc/", {
				method: "POST",
				token: await workos.accessToken(workosUserId),
				body: toLines([{ _tag: "Request", id: 0, tag, payload, headers: [] }]),
			});
			const [answer] = fromLines(await response.text());
			return { ...Object(answer), reported: reported.splice(0) };
		},
		/**
		 * An API client signed in as this WorkOS user. Calls made in the same
		 * tick share one request, as they do in the web app; every request the
		 * client sends is pushed to `requests`.
		 */
		as(workosUserId: string, requests: Request[] = []): ApiClient {
			const token = workos.accessToken(workosUserId);
			return createApiClient(
				createRpcCall({
					url: `${API_ORIGIN}/api/rpc`,
					fetch: async (request) => {
						requests.push(request);
						request.headers.set("Authorization", `Bearer ${await token}`);
						return handle(request);
					},
				}),
			);
		},
	};
}

export type TestApi = ReturnType<typeof createTestApi>;
