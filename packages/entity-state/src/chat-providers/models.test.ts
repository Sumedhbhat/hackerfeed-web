import { describe, expect, it } from "vitest";
import { buildChatUrl, CHAT_PROVIDER_IDS } from "./models";

describe("buildChatUrl", () => {
	it.each(CHAT_PROVIDER_IDS)(
		"puts the prompt in %s's q parameter",
		(provider) => {
			const url = new URL(buildChatUrl(provider, "Explain\nthis"));
			expect(url.protocol).toBe("https:");
			expect(url.searchParams.get("q")).toBe("Explain\nthis");
		},
	);
});
