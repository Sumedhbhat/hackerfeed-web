import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
import { adopt } from "alchemy/AdoptPolicy";
import * as Effect from "effect/Effect";
import { stages } from "../stages.ts";

export const repository = { owner: "Sumedhbhat", repository: "hackerfeed-web" };

const GITHUB_ACTIONS_APP = 15368;
const ADMIN_ROLE = 5;

const environment = (
	id: string,
	props: Omit<GitHub.EnvironmentProps, keyof typeof repository>,
) =>
	GitHub.Environment(id, {
		...repository,
		deploymentBranchPolicy: { customBranchPolicies: ["master"] },
		...props,
	}).pipe(adopt(true), Alchemy.RemovalPolicy.retain());

// Every environment accepts only master's workflows, so no branch or pull
// request can reach its secrets. Admins approve production deploys. Removing
// an environment from code leaves it, and its secrets, in place.
export const environments = (admins: string[]) =>
	Effect.gen(function* () {
		yield* environment("DevEnvironment", {
			name: stages.dev.environment,
		});
		yield* environment("ProductionEnvironment", {
			name: stages.prod.environment,
			reviewers: { users: [repository.owner, ...admins] },
			preventSelfReview: false,
		});
		const preview = yield* environment("PreviewEnvironment", {
			name: "preview",
		});
		const previewToken = yield* environment("PreviewTokenEnvironment", {
			name: "preview-token",
		});
		return { preview, previewToken };
	});

// Changes reach master only through pull requests the code owner approved,
// and a new push dismisses that approval. The access workflow's app pushes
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
			dismissStaleReviewsOnPush: true,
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
