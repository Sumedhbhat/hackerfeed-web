import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import { repository } from "./repository.ts";

export interface People {
	admins: string[];
	contributors: string[];
}

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

// GitHub allows six deployment reviewers; the owner is always one of them.
const MAX_ADMINS = 5;

export const checkPeople = (people: People) => {
	const all = [...people.admins, ...people.contributors];
	const problems = [
		...all
			.filter((login) => !LOGIN.test(login))
			.map((login) => `"${login}" is not a GitHub username`),
		...all
			.filter((login, index) => all.indexOf(login) !== index)
			.map((login) => `${login} is listed twice`),
		...all
			.filter((login) => login === repository.owner)
			.map((login) => `${login} owns the repository and needs no entry`),
		...(people.admins.length > MAX_ADMINS
			? [`at most ${MAX_ADMINS} admins can review deploys`]
			: []),
	];
	if (problems.length > 0) {
		throw new Error(`infra/people.json: ${problems.join("; ")}`);
	}
	return people;
};

// Personal repositories have no teams or roles: every collaborator can push.
// Removing someone from people.json removes their access.
export const collaborators = (people: People) =>
	Effect.gen(function* () {
		for (const username of [...people.admins, ...people.contributors]) {
			yield* GitHub.Collaborator(`Collaborator-${username}`, {
				...repository,
				username,
				permission: "push",
			}).pipe(Alchemy.RemovalPolicy.destroy());
		}
	});
