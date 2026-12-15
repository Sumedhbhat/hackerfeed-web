import { vi } from "vitest";

export const authMock = { user: null as { id: string } | null };
export const apiMock = {
	add: vi.fn(),
	list: vi.fn(),
	remove: vi.fn(),
	clear: vi.fn(),
};
