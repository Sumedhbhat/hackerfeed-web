import { fake } from "@autoskeleton/react";

export type AuthSessionUser = {
	id: string;
	email: string;
	firstName: string | null;
	lastName: string | null;
	profilePictureUrl: string | null;
};

export const SESSION_USER_PLACEHOLDER: AuthSessionUser = {
	id: fake.id(0),
	email: fake.email(),
	firstName: fake.text(6),
	lastName: fake.text(8),
	profilePictureUrl: null,
};

export function sessionUserName(user: AuthSessionUser): string {
	return (
		[user.firstName, user.lastName].filter(Boolean).join(" ") || user.email
	);
}

export function sessionUserInitials(user: AuthSessionUser): string {
	const first = user.firstName?.[0] ?? "";
	const last = user.lastName?.[0] ?? "";
	if (first || last) return `${first}${last}`.toUpperCase();
	return user.email[0].toUpperCase();
}
