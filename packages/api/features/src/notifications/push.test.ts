import { pushSubscriptions } from "@hackerfeed/entity-state/tables";
import { Effect } from "effect";
import { describe, expect, onTestFinished, vi } from "vitest";
import { INTEGRATION, test } from "../test";
import { createVapidKeys, pushEndpoint } from "../testing/external-services";
import { appUserIdOf, ingestEdition } from "../testing/seed";
import { deliverAt, EDITION, INDIA_DIGEST, runAt, settingsAt } from "./testing";
import { WebPush } from "./web-push";

describe("push notifications", () => {
	test(
		"nudge each of the reader's browsers, with no payload",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const other = await appUserIdOf(database, "user_other");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("laptop"));
			await settings.subscribePush(reader, pushEndpoint("phone"));
			await settings.subscribePush(other, pushEndpoint("other"));
			await ingestEdition({ database, huggingFace }, EDITION);

			const result = await deliverAt(database, "2026-06-21T00:05:00Z", {
				vapid: { ...keys, subject: "https://hackerfeed.test" },
			});

			expect(result.pushes).toBe(2);
			expect(pushService.requests.map((request) => request.url).sort()).toEqual(
				[pushEndpoint("laptop"), pushEndpoint("phone")],
			);
			const [request] = pushService.requests;
			expect(request?.headers.get("ttl")).toBe("86400");
			expect(await request?.arrayBuffer()).toHaveProperty("byteLength", 0);
		},
	);

	test(
		"carry a VAPID token the push service can verify",
		INTEGRATION,
		async ({ database, pushService }) => {
			const keys = await createVapidKeys();
			const sent = await runAt(
				database,
				"2026-06-21T00:00:00Z",
				WebPush.use((push) => push.send(pushEndpoint("laptop"))).pipe(
					Effect.provide(
						WebPush.layer({ ...keys, subject: "https://hackerfeed.test" }),
					),
				),
			);

			expect(sent).toBe("sent");

			const authorization =
				pushService.requests[0]?.headers.get("authorization");
			const [, token, publicKey] =
				authorization?.match(/^vapid t=([^,]+), k=(.+)$/) ?? [];
			expect(publicKey).toBe(keys.publicKey);
			const [header, claims, signature] = (token ?? "").split(".");
			expect(
				await crypto.subtle.verify(
					{ name: "ECDSA", hash: "SHA-256" },
					keys.verifyKey,
					Buffer.from(signature ?? "", "base64url"),
					new TextEncoder().encode(`${header}.${claims}`),
				),
			).toBe(true);
			expect(
				JSON.parse(Buffer.from(claims ?? "", "base64url").toString()),
			).toEqual({
				aud: "https://fcm.googleapis.com",
				exp: Date.parse("2026-06-21T12:00:00Z") / 1000,
				sub: "https://hackerfeed.test",
			});
		},
	);

	test(
		"still reach the other push services when signing for one fails",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			const apple = "https://web.push.apple.com/phone";
			await settings.subscribePush(reader, pushEndpoint("laptop"));
			await settings.subscribePush(reader, apple);
			await ingestEdition({ database, huggingFace }, EDITION);
			const sign = vi
				.spyOn(crypto.subtle, "sign")
				.mockRejectedValueOnce(new Error("signing failed"));
			onTestFinished(() => sign.mockRestore());

			const result = await deliverAt(database, "2026-06-21T00:05:00Z", {
				vapid: { ...keys, subject: "https://hackerfeed.test" },
			});

			expect(sign).toHaveBeenCalledTimes(2);
			expect(result.pushes).toBe(1);
			expect(pushService.requests).toHaveLength(1);
		},
	);

	test(
		"forget a browser the push service says is gone",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("old"));
			await settings.subscribePush(reader, pushEndpoint("current"));
			pushService.respondTo(pushEndpoint("old"), 410);
			await ingestEdition({ database, huggingFace }, EDITION);

			await deliverAt(database, "2026-06-21T00:05:00Z", {
				vapid: { ...keys, subject: "https://x.test" },
			});

			expect(
				await database
					.select({ endpoint: pushSubscriptions.endpoint })
					.from(pushSubscriptions),
			).toEqual([{ endpoint: pushEndpoint("current") }]);
		},
	);

	test(
		"keep a browser on a 403, which can be our own key's fault",
		INTEGRATION,
		async ({ database, huggingFace, pushService }) => {
			const keys = await createVapidKeys();
			const reader = await appUserIdOf(database, "user_reader");
			const settings = settingsAt(database, "2026-06-20T09:00:00Z");
			await settings.updateSettings(reader, {
				...INDIA_DIGEST,
				mode: "instant",
			});
			await settings.subscribePush(reader, pushEndpoint("laptop"));
			pushService.respondTo(pushEndpoint("laptop"), 403);
			await ingestEdition({ database, huggingFace }, EDITION);

			const result = await deliverAt(database, "2026-06-21T00:05:00Z", {
				vapid: { ...keys, subject: "https://x.test" },
			});

			expect(result.pushes).toBe(0);
			expect(
				await database
					.select({ endpoint: pushSubscriptions.endpoint })
					.from(pushSubscriptions),
			).toEqual([{ endpoint: pushEndpoint("laptop") }]);
		},
	);
});
