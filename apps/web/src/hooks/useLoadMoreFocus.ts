import { useEffect, useState } from "react";
import { focusFirstIn } from "#/lib/a11y/focus";

// Keyboard users continue at the first new row, rather than staying on (or
// losing focus with) the Load more button.
export function useLoadMoreFocus(listId: string, count: number) {
	const [firstNew, setFirstNew] = useState<number | null>(null);
	useEffect(() => {
		if (firstNew === null || count <= firstNew) return;
		setFirstNew(null);
		focusFirstIn(document.getElementById(listId)?.children[firstNew]);
	}, [count, firstNew, listId]);
	return (loadMore: () => void, from = count) =>
		() => {
			setFirstNew(from);
			loadMore();
		};
}
