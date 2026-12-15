import { expect, it } from "vitest";
import preview from "../preview.run.ts";
import { plan } from "./plan.ts";

it("uploads a pull request's demo as a version of the dev web Worker", async () => {
	const version = (await plan(preview as never, "pr-17"))("Preview").props;
	expect(version.version).toEqual({
		parent: "hackerfeed-web-dev",
		alias: "pr-17",
		message: "PR #17 @ f00d",
		tag: "f00d",
	});
	expect(version).not.toHaveProperty("env");
	expect(version.assets).toMatchObject({
		directory: "../apps/web/dist/client",
	});
});
