import type { AppRouter } from "@hackerfeed/api-client/trpc";
import { createAppRouter } from "@hackerfeed/backend/trpc/router";
import { TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { demoUser } from "#/demo-data/database/app-users";
import { createDemoDatabase } from "./demo-database";

type Procedure = (input: unknown) => Promise<unknown>;

/** The API's own router over the in-memory database, signed in as the demo reader. */
export async function createDemoApi() {
	const database = await createDemoDatabase();
	const caller = createAppRouter().createCaller({
		database,
		user: { workosUserId: demoUser.workosUserId },
	});
	return (path: string, input?: unknown) =>
		(
			path
				.split(".")
				.reduce<unknown>(
					(node, key) => (node as Record<string, unknown>)[key],
					caller,
				) as Procedure
		)(input);
}

let browserApi: ReturnType<typeof createDemoApi> | undefined;
export const demoLink: TRPCLink<AppRouter> =
	() =>
	({ op }) =>
		observable((observer) => {
			if (typeof window === "undefined") {
				observer.error(
					TRPCClientError.from(new Error("Demo state is browser-only")),
				);
				return;
			}
			browserApi ??= createDemoApi();
			browserApi
				.then((api) => api(op.path, op.input))
				.then((data) => {
					observer.next({ result: { data } });
					observer.complete();
				})
				.catch((error) =>
					observer.error(
						TRPCClientError.from(
							error instanceof Error ? error : new Error(String(error)),
						),
					),
				);
		});
