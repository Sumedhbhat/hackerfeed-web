type RouterHistoryState = { __TSR_key?: string; __TSR_index?: number } | null;

function routerHistoryState(): RouterHistoryState {
	if (typeof window === "undefined") return null;
	return window.history.state as RouterHistoryState;
}

export function historyEntryKey(): string | undefined {
	return routerHistoryState()?.__TSR_key;
}

export function historyIndex(): number | undefined {
	return routerHistoryState()?.__TSR_index;
}
