import * as GitHub from "@alchemy.run/github";
import { adopt } from "alchemy/AdoptPolicy";
import * as Effect from "effect/Effect";
import { stages } from "../stages.ts";

export const repository = { owner: "Sumedhbhat", repository: "hackerfeed-web" };

const GITHUB_ACTIONS_APP = 15368;
const ADMIN_ROLE = 5;

// Each stage's secrets live in its environment, which only master can use.
// Admins approve production deploys. Removing an environment from code leaves
// it, and its secrets, in place.
export const environments = (admins: string[]) =>
	Effect.gen(function* () {
		const masterOnly = { customBranchPolicies: ["master"] };
		yield* GitHub.Environment("DevEnvironment", {
			...repository,
			name: stages.dev.githubEnvironment,
			deploymentBranchPolicy: masterOnly,
		}).pipe(adopt(true));
		yield* GitHub.Environment("ProductionEnvironment", {
			...repository,
			name: stages.prod.githubEnvironment,
			deploymentBranchPolicy: masterOnly,
			reviewers: { users: [repository.owner, ...admins] },
			preventSelfReview: false,
		}).pipe(adopt(true));
		return yield* GitHub.Environment("PreviewEnvironment", {
			...repository,
			name: "preview",
		}).pipe(adopt(true));
	});

// Changes reach master only through reviewed pull requests; code owners
// review workflows and infrastructure. The access workflow's app pushes
// people.json changes directly.
export const masterRuleset = (accessAppId: number) =>
	GitHub.Ruleset("MasterRuleset", {
		...repository,
		name: "Master branch protection",
		target: "branch",
		enforcement: "active",
		conditions: { include: ["~DEFAULT_BRANCH"] },
		bypassActors: [
			{
				actorType: "RepositoryRole",
				actorId: ADMIN_ROLE,
				bypassMode: "pull_request",
			},
			{ actorType: "Integration", actorId: accessAppId, bypassMode: "always" },
		],
		deletion: true,
		nonFastForward: true,
		pullRequest: {
			requiredApprovingReviewCount: 0,
			requireCodeOwnerReview: true,
			requireExtraApprovalForUnattributedChanges: true,
			allowedMergeMethods: ["squash", "merge"],
		},
		requiredStatusChecks: {
			checks: [
				{ context: "build", integrationId: GITHUB_ACTIONS_APP },
				{ context: "preview", integrationId: GITHUB_ACTIONS_APP },
			],
		},
	}).pipe(adopt(true));
