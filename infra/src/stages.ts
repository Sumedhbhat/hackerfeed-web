import { Stage } from "alchemy/Stage";
import * as Effect from "effect/Effect";

const WORKERS_DEV_SUBDOMAIN = "kgqk4vdcfq";
const LOCAL_WEB_ORIGIN = "http://localhost:3000";

export const workersDev = (name: string) =>
	`https://${name}.${WORKERS_DEV_SUBDOMAIN}.workers.dev`;

const define = (props: {
	name: "dev" | "prod";
	suffix: string;
	githubEnvironment: string;
	sentryEnvironment: string;
	localSignIn: boolean;
}) => {
	const workers = {
		api: `hackerfeed-api${props.suffix}`,
		web: `hackerfeed-web${props.suffix}`,
	};
	const webUrl = workersDev(workers.web);
	const origins = props.localSignIn ? [webUrl, LOCAL_WEB_ORIGIN] : [webUrl];
	return {
		name: props.name,
		githubEnvironment: props.githubEnvironment,
		sentryEnvironment: props.sentryEnvironment,
		database: `hackerfeed${props.suffix}`,
		workers,
		apiUrl: workersDev(workers.api),
		webUrl,
		signIn: {
			redirectUris: origins.map((origin) => `${origin}/auth/callback`),
			corsOrigins: origins,
		},
	};
};

export const stages = {
	dev: define({
		name: "dev",
		suffix: "-dev",
		githubEnvironment: "dev",
		sentryEnvironment: "dev",
		localSignIn: true,
	}),
	prod: define({
		name: "prod",
		suffix: "",
		githubEnvironment: "production",
		sentryEnvironment: "production",
		localSignIn: false,
	}),
};

export type StageConfig = (typeof stages)[keyof typeof stages];

export const isStageName = (name: string): name is keyof typeof stages =>
	Object.hasOwn(stages, name);

export const currentStage = Effect.gen(function* () {
	const name = yield* Stage;
	if (!isStageName(name)) {
		return yield* Effect.die(
			new Error(
				`Unknown stage "${name}". Deploy with --stage ${Object.keys(stages).join(" or --stage ")}.`,
			),
		);
	}
	return stages[name];
});
