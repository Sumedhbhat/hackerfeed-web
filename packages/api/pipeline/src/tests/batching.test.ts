import { layerD1 } from "@hackerfeed/api-database/client";
import { createApiClient } from "@hackerfeed/entity-state/client";
import { createRpcCall } from "@hackerfeed/entity-state/rpc-call";
import { hfPapers, palettes } from "@hackerfeed/entity-state/tables";
import { eq } from "drizzle-orm";
import { Deferred, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql/SqlClient";
import { describe, expect, vi } from "vitest";
import { createHandler, fromLines, toLines } from "./support/api";
import { INTEGRATION, test } from "./support/test";
import { SUNSET } from "./support/world";

const TRACE_ID = "0123456789abcdef0123456789abcdef";

const captureException = vi.hoisted(() => vi.fn());
vi.mock("@sentry/core", async (importOriginal) => ({
	...(await importOriginal<typeof import("@sentry/core")>()),
	captureException,
}));
vi.mock("@hackerfeed/runtime/logger", async (importOriginal) => ({
	...(await importOriginal<typeof import("@hackerfeed/runtime/logger")>()),
	getTraceId: () => TRACE_ID,
}));

const call = (id: string, tag: string, payload: unknown, headers = {}) => ({
	_tag: "Request",
	id,
	tag,
	payload,
	headers: Object.entries(headers),
});

const createSunset = call("1", "palettes.create", SUNSET);

describe("calls sent together in one request", () => {
	test(
		"each get their own answer, and an expected failure isn't reported",
		INTEGRATION,
		async ({ api, world: { alice } }) => {
			captureException.mockClear();
			const requests: Request[] = [];
			const client = api.as(alice.workosUserId, requests);

			const [account, favorites, missing] = await Promise.allSettled([
				client.settings.get(),
				client.favorites.list(),
				client.palettes.update({ id: crypto.randomUUID(), ...SUNSET }),
			]);

			expect(requests).toHaveLength(1);
			expect(account).toMatchObject({
				status: "fulfilled",
				value: { theme: "dark" },
			});
			expect(
				favorites.status === "fulfilled" &&
					favorites.value.map((story) => story.id).sort(),
			).toEqual([...alice.savedStories].sort());
			expect(missing).toMatchObject({
				status: "rejected",
				reason: { _tag: "PaletteNotFound" },
			});
			expect(captureException).not.toHaveBeenCalled();
		},
	);

	test(
		"run as the request's reader, whatever token a call carries",
		INTEGRATION,
		async ({ api, workos, world: { alice, bob } }) => {
			const response = await api.request("/api/rpc/", {
				method: "POST",
				token: await workos.accessToken(alice.workosUserId),
				body: toLines([
					call("1", "settings.get", null, {
						authorization: `Bearer ${await workos.accessToken(bob.workosUserId)}`,
					}),
				]),
			});

			expect(fromLines(await response.text())).toMatchObject([
				{
					requestId: "1",
					exit: { _tag: "Success", value: { theme: "dark" } },
				},
			]);
		},
	);

	test(
		"run as their own reader while other readers' requests run too",
		INTEGRATION,
		async ({ world: { alice, bob } }) => {
			const answers = await Promise.all(
				Array.from({ length: 10 }, async () => [
					...(await Promise.all([
						alice.client.settings.get(),
						bob.client.settings.get(),
					])),
				]),
			);

			for (const [alices, bobs] of answers) {
				expect(alices.theme).toBe("dark");
				expect(bobs.theme).toBe("light");
			}
		},
	);

	test(
		"ignore a forged owner",
		INTEGRATION,
		async ({ api, workos, world: { alice, bob } }) => {
			const response = await api.request("/api/rpc/", {
				method: "POST",
				token: await workos.accessToken(alice.workosUserId),
				body: toLines([
					call("1", "paperFavorites.remove", {
						arxivId: bob.savedPapers[0],
						appUserId: bob.appUserId,
					}),
				]),
			});

			expect(fromLines(await response.text())).toMatchObject([
				{ requestId: "1", exit: { _tag: "Success" } },
			]);
			expect((await bob.client.paperFavorites.list({})).items).toHaveLength(1);
		},
	);

	test(
		"reject input the contract doesn't allow, without running",
		INTEGRATION,
		async ({ api, database, workos }) => {
			const response = await api.request("/api/rpc/", {
				method: "POST",
				token: await workos.accessToken("user_reader"),
				body: toLines([
					call("1", "palettes.create", {
						...SUNSET,
						baseColor: "url(https://example.com/x)",
					}),
					call("2", "palettes.dropAll", null),
				]),
			});

			expect(fromLines(await response.text())).toMatchObject([
				{
					requestId: "1",
					exit: { cause: [{ defect: { _tag: "InternalError" } }] },
				},
				{ requestId: "2", exit: { _tag: "Failure" } },
			]);
			expect(await database.$count(palettes)).toBe(0);
		},
	);

	test(
		"survive another call's crash, which is reported and never described",
		INTEGRATION,
		async ({ database, workos }) => {
			captureException.mockClear();
			const secret = "no such column: secret_column";
			const broken = Layer.effect(
				SqlClient,
				Effect.map(
					SqlClient,
					(sql) =>
						new Proxy(sql, {
							get: (target, key) =>
								key === "batch"
									? () => Effect.die(new Error(secret))
									: Reflect.get(target, key),
						}),
				),
			).pipe(Layer.provide(layerD1(database.$client)));
			const handle = createHandler({
				workos: { apiHostname: workos.apiHostname, clientId: workos.clientId },
				database: broken,
			});
			const token = await workos.accessToken("user_reader");
			const bodies: string[] = [];
			const client = createApiClient(
				createRpcCall({
					url: "https://api.hackerfeed.test/api/rpc",
					fetch: async (request) => {
						request.headers.set("Authorization", `Bearer ${token}`);
						const response = await handle(request);
						bodies.push(await response.clone().text());
						return response;
					},
				}),
			);

			const [flags, cleared] = await Promise.allSettled([
				client.featureFlags.get(),
				client.favorites.clear(),
			]);

			expect(flags).toMatchObject({ status: "fulfilled" });
			expect(cleared).toMatchObject({
				status: "rejected",
				reason: { _tag: "InternalError", traceId: TRACE_ID },
			});
			expect(bodies.join()).not.toContain("secret_column");
			expect(captureException).toHaveBeenCalledOnce();
			expect(captureException.mock.calls[0]?.[0]).toMatchObject({
				message: secret,
			});
		},
	);

	test(
		"survive stored data the contract doesn't allow, which is reported and never described",
		INTEGRATION,
		async ({ database, world: { alice } }) => {
			captureException.mockClear();
			await database
				.update(hfPapers)
				.set({ arxivId: "corrupt" })
				.where(eq(hfPapers.arxivId, "2606.00001"))
				.run();

			const [flags, edition] = await Promise.allSettled([
				alice.client.featureFlags.get(),
				alice.client.papers.edition({}),
			]);

			expect(flags).toMatchObject({ status: "fulfilled" });
			expect(edition).toMatchObject({
				status: "rejected",
				reason: { _tag: "InternalError", traceId: TRACE_ID },
			});
			expect(captureException).toHaveBeenCalledOnce();
		},
	);

	test(
		"resolve as each is answered",
		INTEGRATION,
		async ({ database, workos }) => {
			const slow = Effect.runSync(Deferred.make<void>());
			const waiting = Layer.effect(
				SqlClient,
				Effect.map(
					SqlClient,
					(sql) =>
						new Proxy(sql, {
							get: (target, key) =>
								key === "batch"
									? () => Effect.as(Deferred.await(slow), [])
									: Reflect.get(target, key),
						}),
				),
			).pipe(Layer.provide(layerD1(database.$client)));
			const handle = createHandler({
				workos: { apiHostname: workos.apiHostname, clientId: workos.clientId },
				database: waiting,
			});
			const token = await workos.accessToken("user_reader");
			const client = createApiClient(
				createRpcCall({
					url: "https://api.hackerfeed.test/api/rpc",
					fetch: async (request) => {
						request.headers.set("Authorization", `Bearer ${token}`);
						return handle(request);
					},
				}),
			);

			const answered: string[] = [];
			const clear = client.favorites.clear().then(() => answered.push("clear"));
			await client.featureFlags.get().then(() => answered.push("flags"));
			Effect.runSync(Deferred.succeed(slow, undefined));
			await clear;

			expect(answered).toEqual(["flags", "clear"]);
		},
	);

	test(
		"are split by the client into requests of at most 10",
		INTEGRATION,
		async ({ api }) => {
			const requests: Request[] = [];
			const client = api.as("user_reader", requests);

			await Promise.all(
				Array.from({ length: 11 }, () => client.featureFlags.get()),
			);

			expect(requests).toHaveLength(2);
		},
	);

	test.for([
		[
			"more than 10 calls",
			toLines(
				Array.from({ length: 11 }, (_, id) =>
					call(String(id), "palettes.create", SUNSET),
				),
			),
		],
		["a body that isn't JSON", "{\n"],
		["something that isn't a call", "null\n"],
		["a valid call before broken JSON", `${toLines([createSunset])}{`],
		[
			"a valid call before one without an ID",
			toLines([createSunset, { _tag: "Request" }]),
		],
		[
			"a valid call before one without a payload",
			toLines([
				createSunset,
				{ ...call("2", "palettes.list", null), payload: undefined },
			]),
		],
		[
			"two calls with one ID",
			toLines([createSunset, call("1", "palettes.list", null)]),
		],
		[
			"a call with a field our client never sends",
			toLines([
				{ ...createSunset, id: "@effect/rpc/notification/0" },
				{ ...call("2", "palettes.list", null), isNotification: true },
			]),
		],
		["nothing", ""],
	] as const)(
		"are refused together when the request holds %s",
		INTEGRATION,
		async ([, body], { api, database, workos }) => {
			const response = await api.request("/api/rpc/", {
				method: "POST",
				token: await workos.accessToken("user_reader"),
				body,
			});

			expect(fromLines(await response.text())).toEqual([
				{ _tag: "Defect", defect: "Expected 1 to 10 API calls" },
			]);
			expect(await database.$count(palettes)).toBe(0);
		},
	);
});
