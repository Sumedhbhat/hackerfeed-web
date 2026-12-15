import { afterEach, expect, it, vi } from "vitest";
import repo from "../repo.run.ts";
import { rotation } from "../src/cloudflare/ci-token.ts";
import { checkPeople } from "../src/github/people.ts";
import { NOW, plan } from "./plan.ts";

const previewToken = `PreviewToken-${rotation(NOW).period}`;

vi.mock("../people.json", () => ({
	default: { admins: ["ada"], contributors: ["grace"] },
}));

afterEach(() => {
	vi.useRealTimers();
});

const planned = () => {
	vi.setSystemTime(NOW);
	return plan(repo as never, "main");
};

it("lets only master use an environment, and admins approve production", async () => {
	const resource = await planned();
	const masterOnly = { customBranchPolicies: ["master"] };
	for (const id of [
		"DevEnvironment",
		"ProductionEnvironment",
		"PreviewEnvironment",
	]) {
		expect(resource(id).props.deploymentBranchPolicy).toEqual(masterOnly);
		expect(resource(id).resource.RemovalPolicy).toBe("retain");
	}
	expect(resource("DevEnvironment").props).toMatchObject({
		name: "dev",
		deploymentBranchPolicy: masterOnly,
	});
	expect(resource("DevEnvironment").props.reviewers).toBeUndefined();
	expect(resource("ProductionEnvironment").props).toMatchObject({
		name: "production",
		deploymentBranchPolicy: masterOnly,
		reviewers: { users: ["Sumedhbhat", "ada"] },
	});
});

it("gives every listed person push access, revoked when they leave the list", async () => {
	const resource = await planned();
	for (const username of ["ada", "grace"]) {
		const collaborator = resource(`Collaborator-${username}`);
		expect(collaborator.props).toMatchObject({ username, permission: "push" });
		expect(collaborator.resource.RemovalPolicy).toBe("destroy");
	}
});

it("keeps master behind reviewed pull requests and passing checks", async () => {
	const ruleset = (await planned())("MasterRuleset").props;
	expect(ruleset).toMatchObject({
		enforcement: "active",
		deletion: true,
		nonFastForward: true,
		pullRequest: {
			requireCodeOwnerReview: true,
			dismissStaleReviewsOnPush: true,
		},
		requiredStatusChecks: {
			checks: [
				expect.objectContaining({ context: "build" }),
				expect.objectContaining({ context: "preview" }),
			],
		},
	});
	expect(ruleset.bypassActors).toEqual([
		{ actorType: "RepositoryRole", actorId: 5, bypassMode: "pull_request" },
		{ actorType: "Integration", actorId: 4242, bypassMode: "always" },
	]);
});

it("lets the preview token change only the dev web Worker", async () => {
	const token = (await planned())(previewToken).props;
	expect(token.policies).toEqual([
		{
			effect: "allow",
			permissionGroups: ["Individual Workers Editor"],
			resources: {
				"com.cloudflare.api.account.test": {
					"com.cloudflare.edge.worker.script.hackerfeed-web-dev-id": "*",
				},
			},
		},
		{
			effect: "allow",
			permissionGroups: ["Workers Scripts Read"],
			resources: { "com.cloudflare.api.account.test": "*" },
		},
	]);
	expect(token.expiresOn).toBe("2027-03-03T00:00:00.000Z");
});

it("hands pull requests only the preview token, through the preview environment", async () => {
	const secret = (await planned())("PreviewTokenSecret").resource
		.Props as unknown as {
		name: string;
		environment: { LogicalId: string };
		value: { expr: { src: { FQN: string } } };
	};
	expect(secret.name).toBe("CLOUDFLARE_API_TOKEN");
	expect(secret.environment.LogicalId).toBe("PreviewEnvironment");
	expect(secret.value.expr.src.FQN).toBe(previewToken);
});

it.each([
	[{ admins: ["bad name"], contributors: [] }, /not a GitHub username/],
	[{ admins: ["ada"], contributors: ["ada"] }, /listed twice/],
	[{ admins: [], contributors: ["Sumedhbhat"] }, /owns the repository/],
	[
		{ admins: ["a", "b", "c", "d", "e", "f"], contributors: [] },
		/at most 5 admins/,
	],
])("rejects people.json %j", (people, message) => {
	expect(() => checkPeople(people)).toThrow(message);
});
