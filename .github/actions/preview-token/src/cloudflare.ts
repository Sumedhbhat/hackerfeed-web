const API = "https://api.cloudflare.com/client/v4";

export type Account = {
	id: string;
	apiToken: string;
	fetch?: typeof fetch;
};

export class CloudflareError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

type Reply<T> = {
	success: boolean;
	result: T;
	errors?: { code: number; message: string }[];
};

export async function cloudflare<T>(
	account: Account,
	method: "GET" | "POST" | "DELETE",
	path: string,
	body?: unknown,
): Promise<T> {
	const send = account.fetch ?? fetch;
	const response = await send(`${API}/accounts/${account.id}${path}`, {
		method,
		headers: {
			authorization: `Bearer ${account.apiToken}`,
			"content-type": "application/json",
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});

	const reply = (await response.json().catch(() => null)) as Reply<T> | null;
	if (response.ok && reply?.success) return reply.result;

	const errors = reply?.errors?.map((e) => `${e.code} ${e.message}`) ?? [];
	const reason = errors.join("; ") || `HTTP ${response.status}`;
	const where = path.split("?")[0];
	throw new CloudflareError(response.status, `${method} ${where}: ${reason}`);
}
