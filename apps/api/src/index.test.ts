import {
	createFakeWorkos,
	createSigningKey,
} from "@hackerfeed/api-auth/testing";
import { expect, it, onTestFinished, vi } from "vitest";
import worker from "./index";

const logError = vi.hoisted(() => vi.fn());
vi.mock("@hackerfeed/runtime/logger", async (importOriginal) => {
	const original =
		await importOriginal<typeof import("@hackerfeed/runtime/logger")>();
	return { ...original, logger: { ...original.logger, error: logError } };
});

type Send = Parameters<typeof worker.fetch>;

const ORIGIN = "https://hackerfeed-web.example.workers.dev";

it("doesn't report a browser that hangs up as a crash", async () => {
	const workos = createFakeWorkos(await createSigningKey());
	vi.stubGlobal(
		"fetch",
		async (...input: ConstructorParameters<typeof Request>) =>
			workos.handle(new Request(...input)),
	);
	onTestFinished(() => {
		vi.unstubAllGlobals();
	});
	const query = vi
		.fn(() => new Promise<unknown>(() => {}))
		.mockResolvedValueOnce({ results: [{ id: "reader" }] });
	const statement = { bind: () => statement, all: query };
	const browser = new AbortController();

	const response = worker.fetch(
		new Request("https://api.example/api/rpc/", {
			method: "POST",
			headers: {
				Origin: ORIGIN,
				Authorization: `Bearer ${await workos.accessToken("user_reader")}`,
			},
			body: JSON.stringify({
				_tag: "Request",
				id: 0,
				tag: "settings.get",
				payload: null,
				headers: [],
			}),
			signal: browser.signal,
		}) as Send[0],
		{
			ALLOWED_ORIGIN: ORIGIN,
			WORKOS_API_HOSTNAME: workos.apiHostname,
			WORKOS_CLIENT_ID: workos.clientId,
			DB: { prepare: () => statement },
		} as unknown as Send[1],
		{ waitUntil: () => {} } as unknown as Send[2],
	);
	await vi.waitFor(() => expect(query).toHaveBeenCalledTimes(2));
	browser.abort();

	expect((await response).status).toBe(499);
	expect(logError).not.toHaveBeenCalled();
});
