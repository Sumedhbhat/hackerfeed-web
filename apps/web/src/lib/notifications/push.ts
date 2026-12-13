import { logger } from "@hackerfeed/runtime/logger";
import { env } from "#/env";
import { getApiClient } from "#/lib/rpc/client";

export type PushState = "unsupported" | "blocked" | "off" | "on";

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
	const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
	const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function sameKey(subscription: PushSubscription, key: Uint8Array): boolean {
	const current = subscription.options.applicationServerKey;
	if (!current) return false;
	const bytes = new Uint8Array(current);
	return (
		bytes.length === key.length && bytes.every((byte, i) => byte === key[i])
	);
}

/** The service worker that shows pushes is only registered in production builds. */
function serverKey(): Uint8Array<ArrayBuffer> | null {
	const key = env.VITE_VAPID_PUBLIC_KEY;
	if (
		!key ||
		import.meta.env.DEV ||
		import.meta.env.VITE_DEMO_DATA === "true" ||
		typeof window === "undefined" ||
		!("serviceWorker" in navigator) ||
		!("PushManager" in window) ||
		!("Notification" in window)
	)
		return null;
	return base64UrlToBytes(key);
}

async function existingSubscription() {
	const registration = await navigator.serviceWorker.getRegistration();
	return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Whether this browser gets pushes, re-registering it with the API if it does (a changed key re-subscribes it). */
export async function readPushState(): Promise<PushState> {
	const key = serverKey();
	if (!key) return "unsupported";
	if (Notification.permission === "denied") return "blocked";
	const subscription = await existingSubscription();
	if (!subscription || Notification.permission !== "granted") return "off";
	if (!sameKey(subscription, key)) return enablePush();
	try {
		await getApiClient().notifications.subscribePush({
			endpoint: subscription.endpoint,
		});
	} catch (error) {
		// The browser is still subscribed; the next visit registers it again.
		logger.warn("Push re-registration failed", { error });
	}
	return "on";
}

const ACTIVATION_TIMEOUT_MS = 10_000;

/** The active service worker, registering it again if that failed at startup. Gives up after 10 s. */
async function activeRegistration(): Promise<ServiceWorkerRegistration> {
	if (!(await navigator.serviceWorker.getRegistration()))
		await navigator.serviceWorker.register("/sw.js", { scope: "/" });
	let timer: ReturnType<typeof setTimeout> | undefined;
	const timeout = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() => reject(new Error("The service worker did not start")),
			ACTIVATION_TIMEOUT_MS,
		);
	});
	try {
		return await Promise.race([navigator.serviceWorker.ready, timeout]);
	} finally {
		clearTimeout(timer);
	}
}

export async function enablePush(): Promise<PushState> {
	const key = serverKey();
	if (!key) return "unsupported";
	if ((await Notification.requestPermission()) !== "granted") return "blocked";

	const registration = await activeRegistration();
	let subscription = await registration.pushManager.getSubscription();
	if (subscription && !sameKey(subscription, key)) {
		await subscription.unsubscribe();
		subscription = null;
	}
	subscription ??= await registration.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: key,
	});
	await getApiClient().notifications.subscribePush({
		endpoint: subscription.endpoint,
	});
	return "on";
}

export async function disablePush(): Promise<PushState> {
	const subscription = await existingSubscription();
	if (subscription) {
		await getApiClient().notifications.unsubscribePush({
			endpoint: subscription.endpoint,
		});
		await subscription.unsubscribe();
	}
	return "off";
}
