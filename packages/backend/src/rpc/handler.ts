import type { DatabaseContext } from "@hackerfeed/api-database/client";
import { RPCHandler } from "@orpc/server/fetch";
import type { AuthenticatedWorkosUser } from "../auth/current-user";
import { createAppRouter } from "./router";

const handler = new RPCHandler(createAppRouter());

export async function handleRpcRequest(
	request: Request,
	user: AuthenticatedWorkosUser,
	database: DatabaseContext,
): Promise<Response> {
	const { matched, response } = await handler.handle(request, {
		prefix: "/api/rpc",
		context: { database, user },
	});
	return matched
		? response
		: Response.json({ error: "Not Found" }, { status: 404 });
}
