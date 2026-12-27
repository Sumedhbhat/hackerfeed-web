import {
	createFakeWorkos,
	createSigningKey,
} from "@hackerfeed/api-auth/testing";
import { expect, it, onTestFinished, vi } from "vitest";
import worker from "./index";

type Send = Parameters<typeof worker.fetch>;

const ORIGIN = "https://hackerfeed-web.example.workers.dev";

it("tells Sentry nothing about requests to other services, and them nothing about the trace", async () => {
	const workos = createFakeWorkos(await createSigningKey());
	const toWorkos: Request[] = [];
	const toSentry: string[] = [];
	vi.stubGlobal(
		"fetch",
		async (...input: ConstructorParameters<typeof Request>) => {
			const request = new Request(...input);
			const answer = workos.handle(request);
			if (answer) toWorkos.push(request);
			else toSentry.push(await request.text());
			return answer ?? new Response("{}");
		},
	);
	onTestFinished(() => {
		vi.unstubAllGlobals();
	});
	const background: Promise<unknown>[] = [];

	const response = await worker.fetch(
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
		}) as Send[0],
		{
			ALLOWED_ORIGIN: ORIGIN,
			WORKOS_API_HOSTNAME: workos.apiHostname,
			WORKOS_CLIENT_ID: workos.clientId,
			SENTRY_DSN: "https://key@sentry.example/1",
			SENTRY_TRACES_SAMPLE_RATE: "1",
			DB: {
				prepare: () => {
					throw new Error("D1 is down");
				},
			},
		} as unknown as Send[1],
		{
			waitUntil: (task: Promise<unknown>) => background.push(task),
		} as unknown as Send[2],
	);
	await response.text();
	await Promise.all(background);

	expect(response.status).toBe(500);
	expect(toSentry.join()).toContain("D1 is down");
	expect(toSentry.join()).not.toContain(workos.apiHostname);
	const [request] = toWorkos;
	expect(request?.headers.has("sentry-trace")).toBe(false);
	expect(request?.headers.has("baggage")).toBe(false);
});
