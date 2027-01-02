import type { D1DatabaseBinding } from "@hackerfeed/api-database/client";
import { Config, ConfigProvider } from "effect";

export type WorkerEnv = {
	DB: D1DatabaseBinding;
	ALLOWED_ORIGIN: string;
	WORKOS_CLIENT_ID: string;
	WORKOS_API_HOSTNAME?: string;
	WORKOS_ISSUER?: string;
	SENTRY_DSN?: string;
	SENTRY_ENVIRONMENT?: string;
	SENTRY_TRACES_SAMPLE_RATE?: string;
	VAPID_PUBLIC_KEY?: string;
	VAPID_PRIVATE_KEY?: string;
};

const optional = (name: string) =>
	Config.String(name).pipe(Config.withDefault(undefined));

const apiConfig = Config.all({
	allowedOrigin: Config.String("ALLOWED_ORIGIN"),
	workos: Config.all({
		clientId: Config.String("WORKOS_CLIENT_ID"),
		apiHostname: optional("WORKOS_API_HOSTNAME"),
		issuer: optional("WORKOS_ISSUER"),
	}),
	vapid: Config.all({
		publicKey: optional("VAPID_PUBLIC_KEY"),
		privateKey: optional("VAPID_PRIVATE_KEY"),
	}),
});

export const readConfig = ({ DB: _, ...vars }: WorkerEnv) =>
	apiConfig.parse(ConfigProvider.fromUnknown(vars));
