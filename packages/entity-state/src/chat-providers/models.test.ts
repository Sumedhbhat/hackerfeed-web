import { describe, expect, it } from "vitest";
import { buildChatUrl, chatProviderIds } from "./models";

describe("buildChatUrl", () => {
	it.each(chatProviderIds)(
		"puts the prompt in %s's q parameter",
		(provider) => {
			const url = new URL(buildChatUrl(provider, "Explain\nthis"));
			expect(url.protocol).toBe("https:");
			expect(url.searchParams.get("q")).toBe("Explain\nthis");
		},
	);
});
