import { configure } from "@testing-library/react";
import { beforeEach } from "vitest";

configure({ asyncUtilTimeout: 5_000 });

const storage = new Map<string, string>();

const localStorageMock: Storage = {
	get length() {
		return storage.size;
	},
	clear() {
		storage.clear();
	},
	getItem(key) {
		return storage.get(key) ?? null;
	},
	key(index) {
		return Array.from(storage.keys())[index] ?? null;
	},
	removeItem(key) {
		storage.delete(key);
	},
	setItem(key, value) {
		storage.set(key, value);
	},
};

Object.defineProperty(globalThis, "localStorage", {
	configurable: true,
	value: localStorageMock,
});

Object.defineProperty(window, "localStorage", {
	configurable: true,
	value: localStorageMock,
});

Object.defineProperty(window, "confirm", {
	configurable: true,
	value: () => false,
	writable: true,
});

beforeEach(() => {
	storage.clear();
});
