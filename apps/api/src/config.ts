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
};

const apiConfig = Config.all({
	allowedOrigin: Config.String("ALLOWED_ORIGIN"),
	workos: Config.all({
		clientId: Config.String("WORKOS_CLIENT_ID"),
		apiHostname: Config.String("WORKOS_API_HOSTNAME").pipe(
			Config.withDefault(undefined),
		),
		issuer: Config.String("WORKOS_ISSUER").pipe(Config.withDefault(undefined)),
	}),
});

export const readConfig = ({ DB: _, ...vars }: WorkerEnv) =>
	apiConfig.parse(ConfigProvider.fromUnknown(vars));
