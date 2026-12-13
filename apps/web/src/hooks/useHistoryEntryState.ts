import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { historyEntryKey } from "#/lib/history-entry";

const saved = new Map<string, unknown>();

/** useState that survives the page unmounting, restored when the reader comes Back to the same history entry. */
export function useHistoryEntryState<T>(
	name: string,
	initial: T,
): [T, Dispatch<SetStateAction<T>>] {
	const [key] = useState(() => {
		const entry = historyEntryKey();
		return entry ? `${entry}:${name}` : undefined;
	});
	const [value, setValue] = useState<T>(() =>
		key && saved.has(key) ? (saved.get(key) as T) : initial,
	);
	useEffect(() => {
		if (key) saved.set(key, value);
	}, [key, value]);
	return [value, setValue];
}
